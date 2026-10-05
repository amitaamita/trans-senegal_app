package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.ChauffeurDTO;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.CompagnieRepository;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChauffeurService {

    private final ChauffeurRepository chauffeurRepository;
    private final CompagnieRepository compagnieRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<Chauffeur> getAllChauffeurs() {
        return chauffeurRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Chauffeur getChauffeurById(Long id) {
        return chauffeurRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé avec l'ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Chauffeur> getChauffeursByCompagnie(Long compagnieId) {
        return chauffeurRepository.findByCompagnie_IdAndDisponibleTrue(compagnieId);
    }

    @Transactional(readOnly = true)
    public List<Chauffeur> getChauffeursDisponibles() {
        return chauffeurRepository.findByDisponibleTrue();
    }

    @Transactional
    public Chauffeur createChauffeur(ChauffeurDTO dto) {
        if (chauffeurRepository.existsByEmail(dto.getEmail())) {
            throw new RuntimeException("Un chauffeur avec cet email existe déjà");
        }
        if (chauffeurRepository.existsByTelephone(dto.getTelephone())) {
            throw new RuntimeException("Un chauffeur avec ce téléphone existe déjà");
        }
        if (chauffeurRepository.existsByNumeroPermis(dto.getNumeroPermis())) {
            throw new RuntimeException("Un chauffeur avec ce numéro de permis existe déjà");
        }

        Compagnie compagnie = null;
        if (dto.getCompagnieId() != null) {
            compagnie = compagnieRepository.findById(dto.getCompagnieId())
                    .orElseThrow(() -> new RuntimeException("Compagnie non trouvée avec l'ID: " + dto.getCompagnieId()));
        }

        Chauffeur chauffeur = new Chauffeur();
        chauffeur.setNom(dto.getNom());
        chauffeur.setPrenom(dto.getPrenom());
        chauffeur.setEmail(dto.getEmail());
        chauffeur.setTelephone(dto.getTelephone());
        chauffeur.setAdresse(dto.getAdresse());
        chauffeur.setMotDePasse(passwordEncoder.encode(dto.getMotDePasse()));
        chauffeur.setNumeroPermis(dto.getNumeroPermis());
        chauffeur.setDateExpirationPermis(dto.getDateExpirationPermis());
        chauffeur.setDisponible(dto.getDisponible());
        chauffeur.setCompagnie(compagnie);

        chauffeur = chauffeurRepository.save(chauffeur);
        log.info("Chauffeur créé: {} {} ({})", dto.getPrenom(), dto.getNom(), dto.getEmail());
        return chauffeur;
    }

    @Transactional
    public Chauffeur updateChauffeur(Long id, ChauffeurDTO dto) {
        Chauffeur chauffeur = getChauffeurById(id);

        if (!chauffeur.getEmail().equals(dto.getEmail()) && chauffeurRepository.existsByEmail(dto.getEmail())) {
            throw new RuntimeException("Un chauffeur avec cet email existe déjà");
        }
        if (!chauffeur.getTelephone().equals(dto.getTelephone()) && chauffeurRepository.existsByTelephone(dto.getTelephone())) {
            throw new RuntimeException("Un chauffeur avec ce téléphone existe déjà");
        }
        if (!chauffeur.getNumeroPermis().equals(dto.getNumeroPermis()) && chauffeurRepository.existsByNumeroPermis(dto.getNumeroPermis())) {
            throw new RuntimeException("Un chauffeur avec ce numéro de permis existe déjà");
        }

        Compagnie compagnie = null;
        if (dto.getCompagnieId() != null) {
            compagnie = compagnieRepository.findById(dto.getCompagnieId())
                    .orElseThrow(() -> new RuntimeException("Compagnie non trouvée avec l'ID: " + dto.getCompagnieId()));
        }

        chauffeur.setNom(dto.getNom());
        chauffeur.setPrenom(dto.getPrenom());
        chauffeur.setEmail(dto.getEmail());
        chauffeur.setTelephone(dto.getTelephone());
        chauffeur.setAdresse(dto.getAdresse());
        if (dto.getMotDePasse() != null && !dto.getMotDePasse().isBlank()) {
            chauffeur.setMotDePasse(passwordEncoder.encode(dto.getMotDePasse()));
        }
        chauffeur.setNumeroPermis(dto.getNumeroPermis());
        chauffeur.setDateExpirationPermis(dto.getDateExpirationPermis());
        chauffeur.setDisponible(dto.getDisponible());
        chauffeur.setCompagnie(compagnie);

        chauffeur = chauffeurRepository.save(chauffeur);
        log.info("Chauffeur mis à jour: {} {}", dto.getPrenom(), dto.getNom());
        return chauffeur;
    }

    @Transactional
    public void deleteChauffeur(Long id) {
        Chauffeur chauffeur = getChauffeurById(id);
        chauffeurRepository.delete(chauffeur);
        log.info("Chauffeur supprimé: {} {}", chauffeur.getPrenom(), chauffeur.getNom());
    }
}