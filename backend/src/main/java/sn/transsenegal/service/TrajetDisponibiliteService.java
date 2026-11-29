package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutBillet;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.BilletRepository;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.TrajetRepository;
import sn.transsenegal.repository.VehiculeRepository;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service vérifie qu'un véhicule et un chauffeur peuvent être affectés à un trajet,
 * et fait avancer automatiquement le statut des trajets : PLANIFIE → EN_COURS → TERMINE.
 * À la fin d'un trajet, il fait expirer les billets non utilisés et rend le chauffeur disponible.
 * QUI L'APPELLE : CompagnieEspaceController et TrajetAdminController (création / modification
 *   d'un trajet), ChauffeurEspaceController (le chauffeur termine son trajet), et une tâche
 *   automatique toutes les 30 secondes.
 * DANS LE PARCOURS : quand la compagnie programme un trajet (vérifications), puis pendant toute
 *   la vie du trajet, jusqu'à l'arrivée du bus.
 */
@Service
@RequiredArgsConstructor
public class TrajetDisponibiliteService {

    private final VehiculeRepository vehiculeRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final TrajetRepository trajetRepository;
    private final BilletRepository billetRepository;

    /**
     * Vérifie qu'on peut affecter ce véhicule et ce chauffeur à un trajet. Ne renvoie rien :
     * si une règle n'est pas respectée, une erreur est levée et le trajet n'est pas enregistré.
     * Reçoit : l'id du véhicule, l'id du chauffeur (peut être null : trajet sans chauffeur)
     * et l'id du trajet en cours de modification (null pour une création), pour ne pas compter
     * ce trajet comme un conflit avec lui-même.
     * Étapes :
     *  1. verrouiller le véhicule (et le chauffeur) le temps de la vérification ;
     *  2. RG21 : permis du chauffeur expiré → refus ;
     *  3. RG22 : chauffeur indisponible → refus (sauf s'il est déjà sur le trajet qu'on modifie) ;
     *  4. RG23 : chauffeur déjà sur un autre trajet non terminé → refus ;
     *  5. RG27 : véhicule déjà sur un autre trajet non terminé → refus.
     * RG26 (véhicule et chauffeur de la même compagnie) est vérifiée dans CompagnieEspaceController.
     */
    @Transactional
    public void verifierDisponibilite(Long vehiculeId, Long chauffeurId, Long trajetIgnoreId) {
        // Étape 1 : verrou (findByIdForUpdate). Si deux trajets sont créés en même temps avec le même bus,
        // le second attend la fin du premier, puis voit le conflit. Véhicule inconnu → « Véhicule non trouvé ».
        vehiculeRepository.findByIdForUpdate(vehiculeId)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));

        if (chauffeurId != null) {
            Chauffeur chauffeur = chauffeurRepository.findByIdForUpdate(chauffeurId)
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
            // Le chauffeur est-il déjà celui du trajet qu'on modifie ? Si oui, son indicateur « indisponible »
            // ne bloque pas : on peut modifier ce trajet (ex. l'heure) sans devoir changer de chauffeur.
            boolean alreadyAssignedToEditedTrip = trajetIgnoreId != null
                    && trajetRepository.findById(trajetIgnoreId)
                    .map(t -> t.getChauffeur() != null && t.getChauffeur().getId().equals(chauffeurId))
                    .orElse(false);
            // Étape 2 : RG21 → « Le permis de ce chauffeur est expiré ».
            if (permisExpire(chauffeur)) {
                throw new RuntimeException("Le permis de ce chauffeur est expiré");
            }
            // Étape 3 : RG22 → « Ce chauffeur est marqué comme indisponible ».
            if (!Boolean.TRUE.equals(chauffeur.getDisponible()) && !alreadyAssignedToEditedTrip) {
                throw new RuntimeException("Ce chauffeur est marqué comme indisponible");
            }
            // Étape 4 : RG23 → « Ce chauffeur est déjà affecté à un trajet non terminé ».
            if (findAffectationChauffeur(chauffeurId, trajetIgnoreId).isPresent()) {
                throw new RuntimeException("Ce chauffeur est déjà affecté à un trajet non terminé");
            }
        }
        // Étape 5 : RG27 → « Ce véhicule est déjà affecté à un trajet non terminé ».
        if (findAffectationVehicule(vehiculeId, trajetIgnoreId).isPresent()) {
            throw new RuntimeException("Ce véhicule est déjà affecté à un trajet non terminé");
        }
    }

    /**
     * Cherche si ce véhicule est déjà pris par un trajet non terminé (autre que celui à ignorer).
     * Renvoie le plus proche dans le temps, ou un Optional vide si le véhicule est libre.
     * (Optional = une « boîte » qui contient un trajet ou rien, pour éviter les null.)
     * Sert pour RG27, et pour afficher dans l'espace compagnie si le véhicule est libre ou non.
     */
    @Transactional(readOnly = true)
    public Optional<Trajet> findAffectationVehicule(Long vehiculeId, Long trajetIgnoreId) {
        return trajetRepository.findByVehicule_IdOrderByDateDepartAsc(vehiculeId).stream()
                .filter(t -> !t.getId().equals(trajetIgnoreId))
                .filter(this::estNonTermine)
                .min(Comparator.comparing(Trajet::getDateDepart, Comparator.nullsLast(Comparator.naturalOrder())));
    }

    // Même chose pour un chauffeur (RG23).
    @Transactional(readOnly = true)
    public Optional<Trajet> findAffectationChauffeur(Long chauffeurId, Long trajetIgnoreId) {
        return trajetRepository.findByChauffeur_IdOrderByDateDepartAsc(chauffeurId).stream()
                .filter(t -> !t.getId().equals(trajetIgnoreId))
                .filter(this::estNonTermine)
                .min(Comparator.comparing(Trajet::getDateDepart, Comparator.nullsLast(Comparator.naturalOrder())));
    }

    // RG21 : vrai si la date d'expiration du permis est avant aujourd'hui
    // (pas de date renseignée = considéré comme valide).
    public boolean permisExpire(Chauffeur chauffeur) {
        return chauffeur.getDateExpirationPermis() != null
            && chauffeur.getDateExpirationPermis().isBefore(java.time.LocalDate.now());
    }

    /**
     * Un trajet est-il encore « non terminé » ?
     * Faux s'il est TERMINE. Sinon vrai tant que l'heure de fin prévue (départ + durée estimée)
     * n'est pas atteinte. Ex. départ 08:00, durée 240 min → non terminé jusqu'à 12:00.
     * On regarde l'heure, pas seulement le statut : un trajet dont l'heure de fin est passée est
     * déjà considéré comme terminé, même si la tâche automatique n'a pas encore changé son statut.
     * Si la date ou la durée manque, on le considère par prudence comme non terminé.
     */
    public boolean estNonTermine(Trajet trajet) {
        if (trajet.getStatut() == StatutTrajet.TERMINE) return false;
        Integer duree = trajet.getDureeEstimee();
        return trajet.getDateDepart() == null || duree == null || duree <= 0
            || LocalDateTime.now().isBefore(trajet.getDateDepart().plusMinutes(duree));
    }

    // Texte affiché à la compagnie pour un véhicule ou un chauffeur déjà pris :
    // « En cours » si le trajet a démarré, sinon « Déjà affecté ».
    public String statutAffectation(Trajet trajet) {
        if (trajet.getStatut() == StatutTrajet.EN_COURS
                || (trajet.getDateDepart() != null && !LocalDateTime.now().isBefore(trajet.getDateDepart()))) {
            return "En cours";
        }
        return "Déjà affecté";
    }

    /**
     * Tâche automatique, RG32 : toutes les 30 secondes, Spring lance cette méthode tout seul
     * (@Scheduled). Elle passe sur tous les trajets EN_COURS puis PLANIFIE et met leur statut à jour
     * selon l'heure (voir actualiserStatut). Un trajet qui a démarré n'est plus PLANIFIE : il sort
     * donc de la recherche des passagers (RG34) et n'est plus réservable (RG35).
     */
    @Scheduled(fixedDelay = 30_000)
    @Transactional
    public void actualiserStatutsAutomatiquement() {
        trajetRepository.findByStatut(StatutTrajet.EN_COURS).forEach(this::actualiserStatut);
        trajetRepository.findByStatut(StatutTrajet.PLANIFIE).forEach(this::actualiserStatut);
    }

    /**
     * Met à jour le statut d'UN trajet selon l'heure actuelle (RG32).
     * Ex. trajet Dakar → Saint-Louis, départ 08:00, durée 240 minutes :
     *  - avant 08:00 : reste PLANIFIE ;
     *  - à partir de 08:00 : passe EN_COURS ;
     *  - à partir de 12:00 (départ + durée) : passe TERMINE, via terminerTrajet.
     * Un trajet déjà TERMINE ou sans date de départ n'est pas touché.
     */
    @Transactional
    public void actualiserStatut(Trajet trajet) {
        if (trajet.getStatut() == StatutTrajet.TERMINE || trajet.getDateDepart() == null) return;
        LocalDateTime maintenant = LocalDateTime.now();
        Integer duree = trajet.getDureeEstimee();
        if (duree != null && duree > 0 && !maintenant.isBefore(trajet.getDateDepart().plusMinutes(duree))) {
            terminerTrajet(trajet);
        } else if (trajet.getStatut() == StatutTrajet.PLANIFIE && !maintenant.isBefore(trajet.getDateDepart())) {
            trajet.setStatut(StatutTrajet.EN_COURS);
            trajetRepository.save(trajet);
        }
    }

    /**
     * Termine un trajet et fait le « ménage » qui va avec. Appelée par la tâche automatique,
     * par le chauffeur (ChauffeurEspaceController) ou par l'admin (TrajetAdminController).
     * Étapes :
     *  1. statut TERMINE ;
     *  2. RG33 : les billets encore VALIDE (ou l'ancien statut CONFIRME) passent à EXPIRE :
     *     un passager qui n'est pas monté ne peut plus utiliser son billet ;
     *  3. RG24 : le chauffeur redevient disponible, sauf s'il a déjà un autre trajet non terminé.
     * Remarque : le signal WebSocket STOPPED (RG59) n'est pas envoyé ici ; c'est
     * ChauffeurEspaceController qui appelle PositionService.signalerArret juste après.
     */
    @Transactional
    public void terminerTrajet(Trajet trajet) {
        trajet.setStatut(StatutTrajet.TERMINE);
        trajetRepository.save(trajet);

        // Les billets non utilisés d'un trajet terminé ne sont plus valables
        List<Billet> billetsNonUtilises = billetRepository.findByReservation_Trajet_IdAndStatutIn(
                trajet.getId(), List.of(StatutBillet.VALIDE, StatutBillet.CONFIRME));
        billetsNonUtilises.forEach(b -> b.setStatut(StatutBillet.EXPIRE));
        billetRepository.saveAll(billetsNonUtilises);

        // Étape 3 : RG24. Trajet sans chauffeur → rien de plus à faire. Le chauffeur est verrouillé
        // pour éviter un conflit avec une affectation faite au même moment.
        if (trajet.getChauffeur() == null) return;
        Chauffeur chauffeur = chauffeurRepository.findByIdForUpdate(trajet.getChauffeur().getId())
                .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
        if (findAffectationChauffeur(chauffeur.getId(), trajet.getId()).isPresent()) return;

        chauffeur.setDisponible(true);
        chauffeurRepository.save(chauffeur);
    }
}