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

@Slf4j
@Service
@RequiredArgsConstructor
public class VehiculeService {

    private final VehiculeRepository vehiculeRepository;
    private final CompagnieRepository compagnieRepository;

    @Transactional(readOnly = true)
    public List<Vehicule> getAllVehicules() {
        return vehiculeRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Vehicule getVehiculeById(Long id) {
        return vehiculeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé avec l'ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Vehicule> getVehiculesByCompagnie(Long compagnieId) {
        return vehiculeRepository.findByCompagnie_Id(compagnieId);
    }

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

    @Transactional
    public void deleteVehicule(Long id) {
        Vehicule vehicule = getVehiculeById(id);
        vehiculeRepository.delete(vehicule);
        log.info("Véhicule supprimé: {}", vehicule.getImmatriculation());
    }
}