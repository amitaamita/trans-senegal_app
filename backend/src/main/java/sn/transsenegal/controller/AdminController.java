package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Activite;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.dto.UtilisateurAdminDTO;
import sn.transsenegal.repository.CompagnieRepository;
import sn.transsenegal.repository.UtilisateurRepository;
import sn.transsenegal.service.ActiviteService;
import sn.transsenegal.service.AdminService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AdminController {

    private final AdminService adminService;
    private final UtilisateurRepository utilisateurRepository;
    private final CompagnieRepository compagnieRepository;
    private final PasswordEncoder passwordEncoder;
    private final ActiviteService activiteService;

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard() {
        Map<String, Object> dashboard = adminService.getDashboard();
        return ResponseEntity.ok(dashboard);
    }

    @GetMapping("/activites")
    public ResponseEntity<List<Activite>> getRecentesActivites() {
        return ResponseEntity.ok(activiteService.getRecentesActivites());
    }

    // ========== GESTION UTILISATEURS ==========

    @GetMapping("/utilisateurs")
    public ResponseEntity<List<UtilisateurAdminDTO>> getAllUtilisateurs() {
        List<UtilisateurAdminDTO> utilisateurs = utilisateurRepository.findAll().stream()
                .map(utilisateur -> new UtilisateurAdminDTO(
                        utilisateur.getId(),
                        utilisateur.getNom(),
                        utilisateur.getPrenom(),
                        utilisateur.getEmail(),
                        utilisateur.getRole(),
                        utilisateur.getActif(),
                        utilisateur.getDateCreation()))
                .toList();
        return ResponseEntity.ok(utilisateurs);
    }

    @PutMapping("/utilisateurs/{id}")
    public ResponseEntity<Utilisateur> updateUtilisateur(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Utilisateur u = utilisateurRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
        if (body.containsKey("actif")) {
            if (u.getRole() == sn.transsenegal.enums.Role.ADMINISTRATEUR && !Boolean.TRUE.equals(body.get("actif"))) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "Un administrateur ne peut pas être désactivé");
            }
            u.setActif((Boolean) body.get("actif"));
        }
        if (body.containsKey("nom")) {
            u.setNom((String) body.get("nom"));
        }
        if (body.containsKey("prenom")) {
            u.setPrenom((String) body.get("prenom"));
        }
        return ResponseEntity.ok(utilisateurRepository.save(u));
    }

    @DeleteMapping("/utilisateurs/{id}")
    public ResponseEntity<Void> deleteUtilisateur(@PathVariable Long id) {
        utilisateurRepository.findById(id).ifPresent(u -> {
            if (u.getRole() == sn.transsenegal.enums.Role.ADMINISTRATEUR) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "Un administrateur ne peut pas être supprimé");
            }
        });
        utilisateurRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // ========== GESTION COMPAGNIES ==========

    @GetMapping("/compagnies")
    public ResponseEntity<List<Compagnie>> getAllCompagnies() {
        return ResponseEntity.ok(compagnieRepository.findAll());
    }

    @GetMapping("/compagnies/{id}")
    public ResponseEntity<Compagnie> getCompagnieById(@PathVariable Long id) {
        Compagnie c = compagnieRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Compagnie non trouvée"));
        return ResponseEntity.ok(c);
    }

    @PostMapping("/compagnies")
    public ResponseEntity<Compagnie> createCompagnie(@RequestBody Map<String, Object> body) {
        String email = (String) body.get("email");
        String telephone = (String) body.get("telephone");
        String motDePasse = (String) body.get("motDePasse");
        if (motDePasse == null || motDePasse.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Le mot de passe est obligatoire");
        }
        if (utilisateurRepository.existsByEmail(email)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Un compte avec cet email existe déjà");
        }
        if (utilisateurRepository.existsByTelephone(sn.transsenegal.entity.Utilisateur.normaliserTelephone(telephone))) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Un compte avec ce numéro de téléphone existe déjà");
        }

        Compagnie c = new Compagnie();
        c.setNom((String) body.get("nom"));
        c.setPrenom((String) body.getOrDefault("prenom", ""));
        c.setEmail((String) body.get("email"));
        c.setTelephone((String) body.get("telephone"));
        c.setMotDePasse(passwordEncoder.encode(motDePasse));
        c.setRole(sn.transsenegal.enums.Role.COMPAGNIE);
        c.setActif(true);
        c.setNomCompagnie((String) body.get("nomCompagnie"));
        c.setNumeroAgrement((String) body.getOrDefault("numeroAgrement", ""));
        c = compagnieRepository.save(c);
        return ResponseEntity.ok(c);
    }

    @PutMapping("/compagnies/{id}")
    public ResponseEntity<Compagnie> updateCompagnie(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Compagnie c = compagnieRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Compagnie non trouvée"));
        if (body.containsKey("nomCompagnie")) {
            c.setNomCompagnie((String) body.get("nomCompagnie"));
        }
        if (body.containsKey("numeroAgrement")) {
            c.setNumeroAgrement((String) body.get("numeroAgrement"));
        }
        if (body.containsKey("nom")) {
            c.setNom((String) body.get("nom"));
        }
        if (body.containsKey("prenom")) {
            c.setPrenom((String) body.get("prenom"));
        }
        if (body.containsKey("email")) {
            c.setEmail((String) body.get("email"));
        }
        if (body.containsKey("telephone")) {
            c.setTelephone((String) body.get("telephone"));
        }
        if (body.get("motDePasse") instanceof String motDePasse && !motDePasse.isBlank()) {
            c.setMotDePasse(passwordEncoder.encode(motDePasse));
        }
        if (body.containsKey("actif")) {
            c.setActif((Boolean) body.get("actif"));
        }
        return ResponseEntity.ok(compagnieRepository.save(c));
    }

    @DeleteMapping("/compagnies/{id}")
    public ResponseEntity<Void> deleteCompagnie(@PathVariable Long id) {
        compagnieRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}