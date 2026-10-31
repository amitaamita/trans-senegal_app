package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.TrajetDTO;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Gare;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.CompagnieRepository;
import sn.transsenegal.repository.GareRepository;
import sn.transsenegal.repository.TrajetRepository;
import sn.transsenegal.repository.VehiculeRepository;
import sn.transsenegal.service.TrajetDisponibiliteService;

import java.util.List;

@RestController
@RequestMapping("/api/admin/trajets")
@RequiredArgsConstructor
public class TrajetAdminController {

    private final TrajetRepository trajetRepository;
    private final GareRepository gareRepository;
    private final CompagnieRepository compagnieRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final VehiculeRepository vehiculeRepository;
    private final TrajetDisponibiliteService trajetDisponibiliteService;

    @GetMapping
    public ResponseEntity<List<Trajet>> getAllTrajets() {
        return ResponseEntity.ok(trajetRepository.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Trajet> getTrajetById(@PathVariable Long id) {
        Trajet trajet = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));
        return ResponseEntity.ok(trajet);
    }

    @PostMapping
    @Transactional
    public ResponseEntity<Trajet> createTrajet(@Valid @RequestBody TrajetDTO dto) {
        Gare gareDepart = gareRepository.findById(dto.getGareDepartId())
                .orElseThrow(() -> new RuntimeException("Gare de départ non trouvée"));
        Gare gareArrivee = gareRepository.findById(dto.getGareArriveeId())
                .orElseThrow(() -> new RuntimeException("Gare d'arrivée non trouvée"));
        Compagnie compagnie = compagnieRepository.findById(dto.getCompagnieId())
                .orElseThrow(() -> new RuntimeException("Compagnie non trouvée"));
        Chauffeur chauffeur = null;
        if (dto.getChauffeurId() != null) {
            chauffeur = chauffeurRepository.findById(dto.getChauffeurId())
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
        }
        Vehicule vehicule = vehiculeRepository.findById(dto.getVehiculeId())
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
        trajetDisponibiliteService.verifierDisponibilite(vehicule.getId(),
            chauffeur != null ? chauffeur.getId() : null, null);

        Trajet trajet = new Trajet();
        trajet.setGareDepart(gareDepart);
        trajet.setGareArrivee(gareArrivee);
        trajet.setDateDepart(dto.getDateDepart());
        trajet.setHeureDepart(dto.getHeureDepart());
        trajet.setPrix(dto.getPrix());
        trajet.setStatut(dto.getStatut() != null ? dto.getStatut() : StatutTrajet.PLANIFIE);
        trajet.setDureeEstimee(dto.getDureeEstimee());
        trajet.setNbPlacesTotal(vehicule.getNbPlaces());
        trajet.setCompagnie(compagnie);
        trajet.setChauffeur(chauffeur);
        trajet.setVehicule(vehicule);

        trajet = trajetRepository.save(trajet);
        return ResponseEntity.status(HttpStatus.CREATED).body(trajet);
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<Trajet> updateTrajet(@PathVariable Long id, @Valid @RequestBody TrajetDTO dto) {
        Trajet trajet = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));

        if (dto.getGareDepartId() != null) {
            Gare gareDepart = gareRepository.findById(dto.getGareDepartId())
                    .orElseThrow(() -> new RuntimeException("Gare de départ non trouvée"));
            trajet.setGareDepart(gareDepart);
        }
        if (dto.getGareArriveeId() != null) {
            Gare gareArrivee = gareRepository.findById(dto.getGareArriveeId())
                    .orElseThrow(() -> new RuntimeException("Gare d'arrivée non trouvée"));
            trajet.setGareArrivee(gareArrivee);
        }
        if (dto.getDateDepart() != null) {
            trajet.setDateDepart(dto.getDateDepart());
        }
        if (dto.getHeureDepart() != null) {
            trajet.setHeureDepart(dto.getHeureDepart());
        }
        if (dto.getPrix() != null) {
            trajet.setPrix(dto.getPrix());
        }
        if (dto.getStatut() == StatutTrajet.TERMINE && trajet.getStatut() != StatutTrajet.TERMINE) {
            // Termine le trajet comme la tâche automatique : billets expirés, chauffeur libéré
            trajetDisponibiliteService.terminerTrajet(trajet);
        } else if (dto.getStatut() != null) {
            trajet.setStatut(dto.getStatut());
        }
        if (dto.getDureeEstimee() != null) {
            trajet.setDureeEstimee(dto.getDureeEstimee());
        }
        if (dto.getChauffeurId() != null) {
            Chauffeur chauffeur = chauffeurRepository.findById(dto.getChauffeurId())
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
            trajet.setChauffeur(chauffeur);
        }
        if (dto.getVehiculeId() != null) {
            Vehicule vehicule = vehiculeRepository.findById(dto.getVehiculeId())
                    .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
            trajet.setVehicule(vehicule);
            trajet.setNbPlacesTotal(vehicule.getNbPlaces());
        }

        trajetDisponibiliteService.verifierDisponibilite(trajet.getVehicule().getId(),
                trajet.getChauffeur() != null ? trajet.getChauffeur().getId() : null, id);

        trajet = trajetRepository.save(trajet);
        return ResponseEntity.ok(trajet);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTrajet(@PathVariable Long id) {
        Trajet trajet = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));
        trajetRepository.delete(trajet);
        return ResponseEntity.noContent().build();
    }
}
