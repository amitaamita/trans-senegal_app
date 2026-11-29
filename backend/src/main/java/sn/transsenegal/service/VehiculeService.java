package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.VehiculeDTO;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.repository.CompagnieRepository;
import sn.transsenegal.repository.VehiculeRepository;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service gère les véhicules (BUS, MINIBUS, CAR) : liste, création, modification, suppression.
 * Chaque véhicule a une immatriculation unique, une marque, un modèle, un nombre de places,
 * un type, une année et une compagnie propriétaire.
 * QUI L'APPELLE : VehiculeController (/api/vehicules). L'espace compagnie
 *   (CompagnieEspaceController) gère aussi ses propres véhicules, avec ses propres contrôles.
 * DANS LE PARCOURS : à la préparation, avant de programmer des trajets. Les places du bus
 *   sont ensuite générées à partir de nbPlaces (RG16, voir TrajetService).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VehiculeService {

    private final VehiculeRepository vehiculeRepository;
    private final CompagnieRepository compagnieRepository;

    // Tous les véhicules.
    @Transactional(readOnly = true)
    public List<Vehicule> getAllVehicules() {
        return vehiculeRepository.findAll();
    }

    // Un véhicule par son id, sinon « Véhicule non trouvé avec l'ID: ... ».
    @Transactional(readOnly = true)
    public Vehicule getVehiculeById(Long id) {
        return vehiculeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé avec l'ID: " + id));
    }

    // Les véhicules d'une compagnie.
    @Transactional(readOnly = true)
    public List<Vehicule> getVehiculesByCompagnie(Long compagnieId) {
        return vehiculeRepository.findByCompagnie_Id(compagnieId);
    }

    /**
     * Crée un véhicule. Reçoit : le formulaire (VehiculeDTO). Renvoie : le véhicule créé.
     * RG14 : refuse une immatriculation déjà enregistrée (ex. "DK-1234-AB"), avec le message
     * « Un véhicule avec cette immatriculation existe déjà ».
     * Compagnie inconnue → « Compagnie non trouvée avec l'ID: ... ».
     */
    @Transactional
    public Vehicule createVehicule(VehiculeDTO dto) {
        if (vehiculeRepository.existsByImmatriculation(dto.getImmatriculation())) {
            throw new RuntimeException("Un véhicule avec cette immatriculation existe déjà");
        }

        Compagnie compagnie = null;
        if (dto.getCompagnieId() != null) {
            compagnie = compagnieRepository.findById(dto.getCompagnieId())
                    .orElseThrow(() -> new RuntimeException("Compagnie non trouvée avec l'ID: " + dto.getCompagnieId()));
        }

        Vehicule vehicule = new Vehicule();
        vehicule.setImmatriculation(dto.getImmatriculation());
        vehicule.setMarque(dto.getMarque());
        vehicule.setModele(dto.getModele());
        vehicule.setNbPlaces(dto.getNbPlaces());
        vehicule.setType(dto.getType());
        vehicule.setAnnee(dto.getAnnee());
        vehicule.setCompagnie(compagnie);

        vehicule = vehiculeRepository.save(vehicule);
        log.info("Véhicule créé: {} ({})", vehicule.getImmatriculation(), vehicule.getMarque());
        return vehicule;
    }

    /**
     * Modifie un véhicule. Reçoit : son id et le formulaire. Renvoie : le véhicule à jour.
     * RG14 vérifiée seulement si l'immatriculation a changé (garder la sienne n'est pas un doublon).
     */
    @Transactional
    public Vehicule updateVehicule(Long id, VehiculeDTO dto) {
        Vehicule vehicule = getVehiculeById(id);

        if (!vehicule.getImmatriculation().equals(dto.getImmatriculation()) &&
                vehiculeRepository.existsByImmatriculation(dto.getImmatriculation())) {
            throw new RuntimeException("Un véhicule avec cette immatriculation existe déjà");
        }

        Compagnie compagnie = null;
        if (dto.getCompagnieId() != null) {
            compagnie = compagnieRepository.findById(dto.getCompagnieId())
                    .orElseThrow(() -> new RuntimeException("Compagnie non trouvée avec l'ID: " + dto.getCompagnieId()));
        }

        vehicule.setImmatriculation(dto.getImmatriculation());
        vehicule.setMarque(dto.getMarque());
        vehicule.setModele(dto.getModele());
        vehicule.setNbPlaces(dto.getNbPlaces());
        vehicule.setType(dto.getType());
        vehicule.setAnnee(dto.getAnnee());
        vehicule.setCompagnie(compagnie);

        vehicule = vehiculeRepository.save(vehicule);
        log.info("Véhicule mis à jour: {}", vehicule.getImmatriculation());
        return vehicule;
    }

    /**
     * Supprime un véhicule par son id.
     * Remarque : ici aucune vérification n'est faite. La règle RG18 (véhicule affecté à un trajet
     * non supprimable) est vérifiée dans CompagnieEspaceController, avant la suppression côté compagnie.
     */
    @Transactional
    public void deleteVehicule(Long id) {
        Vehicule vehicule = getVehiculeById(id);
        vehiculeRepository.delete(vehicule);
        log.info("Véhicule supprimé: {}", vehicule.getImmatriculation());
    }
}