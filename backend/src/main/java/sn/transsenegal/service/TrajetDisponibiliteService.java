package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.TrajetRepository;
import sn.transsenegal.repository.VehiculeRepository;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class TrajetDisponibiliteService {

    private final VehiculeRepository vehiculeRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final TrajetRepository trajetRepository;

    @Transactional
    public void verifierDisponibilite(Long vehiculeId, Long chauffeurId, Long trajetIgnoreId) {
        vehiculeRepository.findByIdForUpdate(vehiculeId)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));

        if (chauffeurId != null) {
            Chauffeur chauffeur = chauffeurRepository.findByIdForUpdate(chauffeurId)
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
            boolean alreadyAssignedToEditedTrip = trajetIgnoreId != null
                    && trajetRepository.findById(trajetIgnoreId)
                    .map(t -> t.getChauffeur() != null && t.getChauffeur().getId().equals(chauffeurId))
                    .orElse(false);
            if (!Boolean.TRUE.equals(chauffeur.getDisponible()) && !alreadyAssignedToEditedTrip) {
                throw new RuntimeException("Ce chauffeur est marqué comme indisponible");
            }
            if (findAffectationChauffeur(chauffeurId, trajetIgnoreId).isPresent()) {
                throw new RuntimeException("Ce chauffeur est déjà affecté à un trajet non terminé");
            }
        }
        if (findAffectationVehicule(vehiculeId, trajetIgnoreId).isPresent()) {
            throw new RuntimeException("Ce véhicule est déjà affecté à un trajet non terminé");
        }
    }

    @Transactional(readOnly = true)
    public Optional<Trajet> findAffectationVehicule(Long vehiculeId, Long trajetIgnoreId) {
        return trajetRepository.findByVehicule_IdOrderByDateDepartAsc(vehiculeId).stream()
                .filter(t -> !t.getId().equals(trajetIgnoreId))
                .filter(this::estNonTermine)
                .min(Comparator.comparing(Trajet::getDateDepart, Comparator.nullsLast(Comparator.naturalOrder())));
    }

    @Transactional(readOnly = true)
    public Optional<Trajet> findAffectationChauffeur(Long chauffeurId, Long trajetIgnoreId) {
        return trajetRepository.findByChauffeur_IdOrderByDateDepartAsc(chauffeurId).stream()
                .filter(t -> !t.getId().equals(trajetIgnoreId))
                .filter(this::estNonTermine)
                .min(Comparator.comparing(Trajet::getDateDepart, Comparator.nullsLast(Comparator.naturalOrder())));
    }

    public boolean estNonTermine(Trajet trajet) {
        if (trajet.getStatut() == StatutTrajet.TERMINE) return false;
        Integer duree = trajet.getDureeEstimee();
        return trajet.getDateDepart() == null || duree == null || duree <= 0
            || LocalDateTime.now().isBefore(trajet.getDateDepart().plusMinutes(duree));
    }

    public String statutAffectation(Trajet trajet) {
        if (trajet.getStatut() == StatutTrajet.EN_COURS
                || (trajet.getDateDepart() != null && !LocalDateTime.now().isBefore(trajet.getDateDepart()))) {
            return "En cours";
        }
        return "Déjà affecté";
    }

    @Scheduled(fixedDelay = 30_000)
    @Transactional
    public void actualiserStatutsAutomatiquement() {
        trajetRepository.findByStatut(StatutTrajet.EN_COURS).forEach(this::actualiserStatut);
        trajetRepository.findByStatut(StatutTrajet.PLANIFIE).forEach(this::actualiserStatut);
    }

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

    @Transactional
    public void terminerTrajet(Trajet trajet) {
        trajet.setStatut(StatutTrajet.TERMINE);
        trajetRepository.save(trajet);

        if (trajet.getChauffeur() == null) return;
        Chauffeur chauffeur = chauffeurRepository.findByIdForUpdate(trajet.getChauffeur().getId())
                .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
        if (findAffectationChauffeur(chauffeur.getId(), trajet.getId()).isPresent()) return;

        chauffeur.setDisponible(true);
        chauffeurRepository.save(chauffeur);
    }
}