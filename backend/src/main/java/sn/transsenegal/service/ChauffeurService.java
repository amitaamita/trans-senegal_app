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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service gère les chauffeurs : liste, recherche, création, modification, suppression.
 * Un chauffeur est un utilisateur qui conduit les bus d'une compagnie. Il a un numéro de permis,
 * une date d'expiration du permis et un indicateur « disponible ».
 * QUI L'APPELLE : ChauffeurController (/api/chauffeurs). L'espace compagnie
 *   (CompagnieEspaceController) gère aussi ses propres chauffeurs, avec ses propres contrôles.
 * DANS LE PARCOURS : à la préparation : on enregistre les chauffeurs avant de pouvoir
 *   les affecter à des trajets.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ChauffeurService {

    private final ChauffeurRepository chauffeurRepository;
    private final CompagnieRepository compagnieRepository;
    private final PasswordEncoder passwordEncoder;

    // Tous les chauffeurs de la base.
    @Transactional(readOnly = true)
    public List<Chauffeur> getAllChauffeurs() {
        return chauffeurRepository.findAll();
    }

    // Un chauffeur par son id, sinon erreur « Chauffeur non trouvé avec l'ID: ... ».
    @Transactional(readOnly = true)
    public Chauffeur getChauffeurById(Long id) {
        return chauffeurRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé avec l'ID: " + id));
    }

    // Attention : malgré son nom, renvoie seulement les chauffeurs DISPONIBLES de la compagnie
    // (findByCompagnie_IdAndDisponibleTrue), c'est-à-dire ceux qu'on peut affecter (RG22).
    @Transactional(readOnly = true)
    public List<Chauffeur> getChauffeursByCompagnie(Long compagnieId) {
        return chauffeurRepository.findByCompagnie_IdAndDisponibleTrue(compagnieId);
    }

    // Tous les chauffeurs marqués disponibles, toutes compagnies confondues.
    @Transactional(readOnly = true)
    public List<Chauffeur> getChauffeursDisponibles() {
        return chauffeurRepository.findByDisponibleTrue();
    }

    /**
     * Crée un chauffeur.
     * Reçoit : un ChauffeurDTO (le formulaire : nom, prénom, email, téléphone, adresse, mot de passe,
     * numéro et date d'expiration du permis, disponibilité, compagnie).
     * Renvoie : le chauffeur enregistré.
     * Étapes :
     *  1. vérifier que l'email (RG02), le téléphone (RG03) et le numéro de permis (RG19)
     *     ne sont pas déjà utilisés par un autre chauffeur ;
     *  2. retrouver la compagnie du chauffeur si elle est indiquée ;
     *  3. remplir l'objet Chauffeur, chiffrer son mot de passe (RG04) et l'enregistrer.
     */
    @Transactional
    public Chauffeur createChauffeur(ChauffeurDTO dto) {
        // Étape 1 : un doublon arrête tout avec un message clair, ex. « Un chauffeur avec ce numéro
        // de permis existe déjà » (RG19 : un permis correspond à une seule personne).
        if (chauffeurRepository.existsByEmail(dto.getEmail())) {
            throw new RuntimeException("Un chauffeur avec cet email existe déjà");
        }
        if (chauffeurRepository.existsByTelephone(dto.getTelephone())) {
            throw new RuntimeException("Un chauffeur avec ce téléphone existe déjà");
        }
        if (chauffeurRepository.existsByNumeroPermis(dto.getNumeroPermis())) {
            throw new RuntimeException("Un chauffeur avec ce numéro de permis existe déjà");
        }

        // Étape 2 : compagnie inconnue → « Compagnie non trouvée avec l'ID: ... ».
        Compagnie compagnie = null;
        if (dto.getCompagnieId() != null) {
            compagnie = compagnieRepository.findById(dto.getCompagnieId())
                    .orElseThrow(() -> new RuntimeException("Compagnie non trouvée avec l'ID: " + dto.getCompagnieId()));
        }

        // Étape 3 : RG04 - le mot de passe est chiffré avec BCrypt avant d'être stocké.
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

    /**
     * Modifie un chauffeur existant. Reçoit : son id et le formulaire. Renvoie : le chauffeur à jour.
     * Mêmes contrôles d'unicité qu'à la création (RG02, RG03, RG19), mais seulement si la valeur
     * a changé : garder son propre numéro de permis n'est pas un doublon.
     * Le mot de passe n'est changé (et rechiffré en BCrypt, RG04) que si un nouveau est saisi.
     * Remarque : ici le nom peut être modifié, car c'est la gestion (admin) qui modifie.
     * RG08 concerne le chauffeur qui modifie son propre profil (voir AuthService.updateProfil).
     */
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
        // Champ mot de passe laissé vide = on garde l'ancien.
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

    // Supprime un chauffeur par son id (erreur « Chauffeur non trouvé » s'il n'existe pas).
    @Transactional
    public void deleteChauffeur(Long id) {
        Chauffeur chauffeur = getChauffeurById(id);
        chauffeurRepository.delete(chauffeur);
        log.info("Chauffeur supprimé: {} {}", chauffeur.getPrenom(), chauffeur.getNom());
    }
}