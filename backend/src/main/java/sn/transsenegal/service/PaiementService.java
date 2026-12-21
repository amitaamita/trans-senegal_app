package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.entity.Transaction;
import sn.transsenegal.enums.MoyenPaiement;
import sn.transsenegal.enums.StatutPlace;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.enums.StatutTransaction;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TransactionRepository;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service s'occupe du paiement d'une réservation provisoire.
 * Le paiement par Wave ou Orange Money est SIMULÉ (RG44) : aucun argent réel ne circule,
 * on enregistre une transaction comme si l'opérateur avait accepté.
 * Si le paiement réussit : transaction EFFECTUEE, réservation CONFIRMEE et billet créé (RG47).
 * QUI L'APPELLE : PaiementController (/api/paiement), depuis l'écran Angular de paiement
 *   où le passager choisit Wave ou Orange Money.
 * DANS LE PARCOURS : juste après le choix du siège, pendant les 10 minutes où la place
 *   est bloquée pour lui (RG38).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaiementService {

    private final TransactionRepository transactionRepository;
    private final ReservationRepository reservationRepository;
    private final BilletService billetService;
    private final ActiviteService activiteService;

    /**
     * Simule le paiement d'une réservation.
     * Reçoit : l'id de la réservation et le moyen de paiement (WAVE ou ORANGE_MONEY).
     * Renvoie : une Map avec le résultat (succes, référence de la transaction, id du billet,
     * contenu du QR code, message).
     * Étapes :
     *  1. charger la réservation en la verrouillant ;
     *  2. RG45 : vérifier qu'elle est EN_ATTENTE et pas expirée ;
     *  3. RG46 : vérifier qu'elle n'a pas déjà été payée ;
     *  4. simuler la réponse de l'opérateur (RG44) ;
     *  5. si succès (RG47) : transaction EFFECTUEE, réservation CONFIRMEE, billet généré, place OCCUPEE ;
     *  6. si échec : transaction ECHOUEE, la réservation reste en attente.
     * @Transactional : tout est fait en un seul bloc. Si une étape échoue (ex. place déjà vendue),
     * tout est annulé : ni transaction, ni confirmation, ni billet ne sont enregistrés.
     */
    @Transactional
    public Map<String, Object> simulerPaiement(Long reservationId, MoyenPaiement moyen, Long passagerId) {
        // Étape 1 : findByIdForUpdate pose un « verrou » sur cette réservation en base : si deux
        // opérations arrivent en même temps (double clic sur « Payer », ou la tâche d'expiration),
        // la deuxième attend que la première soit finie. On évite ainsi de payer deux fois.
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + reservationId));
        // Seul le passager qui a fait la réservation peut la payer.
        if (!reservation.getPassager().getId().equals(passagerId)) {
            throw new RuntimeException("Cette réservation ne vous appartient pas");
        }

        // Étape 2 : RG45. Réservation annulée, expirée ou déjà confirmée
        // → « Cette réservation provisoire n'est plus active ».
        if (reservation.getStatut() != StatutReservation.EN_ATTENTE) {
            throw new RuntimeException("Cette réservation provisoire n'est plus active");
        }
        // Les 10 minutes sont écoulées (RG38)
        // → « Le délai de paiement est dépassé. Veuillez choisir une nouvelle place. »
        if (reservation.getDateExpiration() == null || !reservation.getDateExpiration().isAfter(LocalDateTime.now())) {
            throw new RuntimeException("Le délai de paiement est dépassé. Veuillez choisir une nouvelle place.");
        }

        // Étape 3 : RG46 - une réservation n'est payée qu'une seule fois. S'il existe déjà une
        // transaction EFFECTUEE → « Cette réservation a déjà été payée ».
        // Check if already paid
        boolean dejaPaye = reservation.getTransactions().stream()
                .anyMatch(t -> t.getStatut() == StatutTransaction.EFFECTUEE);
        if (dejaPaye) {
            throw new RuntimeException("Cette réservation a déjà été payée");
        }

        // Étape 4 : RG44 - simulation. random.nextInt(100) < 100 est toujours vrai : le paiement
        // réussit à 100 %. Mettre par exemple 90 donnerait environ 10 % d'échecs.
        // Simulate payment (100% success rate for testing)
        Random random = new Random();
        boolean paiementReussi = random.nextInt(100) < 100;

        // La transaction garde le montant figé de la réservation (RG42), le moyen de paiement et la date.
        // estSimule = true rappelle que ce n'est pas un vrai paiement.
        Transaction transaction = new Transaction();
        transaction.setMontant(reservation.getMontantTotal());
        transaction.setMoyenPaiement(moyen);
        transaction.setDateTransaction(LocalDateTime.now());
        transaction.setReservation(reservation);
        transaction.setEstSimule(true);

        Map<String, Object> result = new HashMap<>();
        result.put("reservationId", reservationId);
        result.put("montant", reservation.getMontantTotal());
        result.put("moyenPaiement", moyen.name());
        result.put("estSimule", true);

        // Étape 5 : paiement accepté (RG47).
        if (paiementReussi) {
            transaction.setStatut(StatutTransaction.EFFECTUEE);
            transaction = transactionRepository.save(transaction);

            // La réservation devient CONFIRMEE ; la date d'expiration n'a plus de sens, on l'efface.
            reservation.setStatut(StatutReservation.CONFIRMEE);
            reservation.setDateExpiration(null);
            // RG43 : PostgreSQL a un index unique « partiel » sur (trajet, place) pour les seules
            // réservations CONFIRMEE : un siège ne peut être vendu qu'une fois par trajet.
            // Si le siège 12 du Dakar → Saint-Louis est déjà vendu, la base refuse l'écriture
            // et le passager voit « Cette place a déjà été vendue pour ce trajet... ».
            try {
                // Force l'écriture maintenant : l'index unique (trajet, place) refuse une place déjà vendue
                reservationRepository.saveAndFlush(reservation);
            } catch (DataIntegrityViolationException e) {
                throw new RuntimeException("Cette place a déjà été vendue pour ce trajet. Veuillez choisir une autre place.");
            }

            // RG48 : création du billet unique avec son QR code (voir BilletService).
            // Generate billet
            var billet = billetService.genererBillet(reservationId);

            // La place passe à OCCUPEE (vendue).
            // Update place status
            reservation.getPlace().setStatut(StatutPlace.OCCUPEE);

            // Réponse envoyée à Angular, avec l'id du billet pour pouvoir l'afficher.
            result.put("succes", true);
            result.put("transactionReference", transaction.getReference());
            result.put("billetId", billet.getId());
            result.put("qrCode", billet.getQrCode());
            result.put("message", "Paiement effectué avec succès. Billet généré.");

            log.info("Paiement simulé réussi pour réservation {}: {} via {}",
                    reservation.getCode(), transaction.getReference(), moyen);
            // Trace dans le journal de l'admin, ex. « Nouvelle réservation RES-482913 pour Dakar → Saint-Louis ».
            activiteService.enregistrerActivite("RESERVATION",
                    "Nouvelle réservation " + reservation.getCode() + " pour " + reservation.getTrajet().getGareDepart().getVille() + " → " + reservation.getTrajet().getGareArrivee().getVille(),
                    reservation.getPassager().getEmail(), reservation.getPassager().getPrenom() + " " + reservation.getPassager().getNom());
        } else {
            // Étape 6 : paiement refusé (n'arrive pas avec le réglage actuel à 100 %). La transaction est
            // gardée comme ECHOUEE et la réservation reste EN_ATTENTE : le passager peut réessayer
            // tant que ses 10 minutes ne sont pas écoulées.
            transaction.setStatut(StatutTransaction.ECHOUEE);
            transaction = transactionRepository.save(transaction);

            result.put("succes", false);
            result.put("transactionReference", transaction.getReference());
            result.put("message", "Le paiement a échoué. Veuillez réessayer.");

            log.warn("Paiement simulé échoué pour réservation {}: {} via {}",
                    reservation.getCode(), transaction.getReference(), moyen);
        }

        return result;
    }
}
