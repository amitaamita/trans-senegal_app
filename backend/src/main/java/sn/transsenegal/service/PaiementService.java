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

@Slf4j
@Service
@RequiredArgsConstructor
public class PaiementService {

    private final TransactionRepository transactionRepository;
    private final ReservationRepository reservationRepository;
    private final BilletService billetService;
    private final ActiviteService activiteService;

    @Transactional
    public Map<String, Object> simulerPaiement(Long reservationId, MoyenPaiement moyen) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + reservationId));

        if (reservation.getStatut() != StatutReservation.EN_ATTENTE) {
            throw new RuntimeException("Cette réservation provisoire n'est plus active");
        }
        if (reservation.getDateExpiration() == null || !reservation.getDateExpiration().isAfter(LocalDateTime.now())) {
            throw new RuntimeException("Le délai de paiement est dépassé. Veuillez choisir une nouvelle place.");
        }

        // Check if already paid
        boolean dejaPaye = reservation.getTransactions().stream()
                .anyMatch(t -> t.getStatut() == StatutTransaction.EFFECTUEE);
        if (dejaPaye) {
            throw new RuntimeException("Cette réservation a déjà été payée");
        }

        // Simulate payment (100% success rate for testing)
        Random random = new Random();
        boolean paiementReussi = random.nextInt(100) < 100;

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

        if (paiementReussi) {
            transaction.setStatut(StatutTransaction.EFFECTUEE);
            transaction = transactionRepository.save(transaction);

            reservation.setStatut(StatutReservation.CONFIRMEE);
            reservation.setDateExpiration(null);
            try {
                // Force l'écriture maintenant : l'index unique (trajet, place) refuse une place déjà vendue
                reservationRepository.saveAndFlush(reservation);
            } catch (DataIntegrityViolationException e) {
                throw new RuntimeException("Cette place a déjà été vendue pour ce trajet. Veuillez choisir une autre place.");
            }

            // Generate billet
            var billet = billetService.genererBillet(reservationId);

            // Update place status
            reservation.getPlace().setStatut(StatutPlace.OCCUPEE);

            result.put("succes", true);
            result.put("transactionReference", transaction.getReference());
            result.put("billetId", billet.getId());
            result.put("qrCode", billet.getQrCode());
            result.put("message", "Paiement effectué avec succès. Billet généré.");

            log.info("Paiement simulé réussi pour réservation {}: {} via {}",
                    reservation.getCode(), transaction.getReference(), moyen);
            activiteService.enregistrerActivite("RESERVATION",
                    "Nouvelle réservation " + reservation.getCode() + " pour " + reservation.getTrajet().getGareDepart().getVille() + " → " + reservation.getTrajet().getGareArrivee().getVille(),
                    reservation.getPassager().getEmail(), reservation.getPassager().getPrenom() + " " + reservation.getPassager().getNom());
        } else {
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
