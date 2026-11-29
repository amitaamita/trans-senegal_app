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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'espace de l'ADMINISTRATEUR de la plateforme : tableau de bord (statistiques), journal
 * des activités récentes, gestion des utilisateurs (activer, désactiver, supprimer) et
 * gestion des compagnies de transport (c'est l'admin qui crée les comptes compagnie, RG05).
 * Préfixe d'URL commun : /api/admin
 * Rôle requis (SecurityConfig) : ADMINISTRATEUR (règle /api/admin/**). Un passager, une
 * compagnie ou un chauffeur reçoit 403 avant même d'entrer dans ce fichier (RG09).
 * QUI L'APPELLE : features/admin/dashboard-admin, features/admin/gestion-utilisateurs,
 * features/admin/gestion-compagnies-admin.
 * DANS LE PARCOURS : avant tout, l'admin crée les compagnies (ex. « Trans Sénégal Express »).
 * Ensuite chaque compagnie crée ses véhicules, chauffeurs et trajets. L'admin surveille
 * l'ensemble depuis son tableau de bord.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP envoyées par Angular et renvoie une réponse.
 * - Endpoint : une adresse d'API, ex. « GET /api/admin/dashboard ».
 * - @GetMapping / @PostMapping / @PutMapping / @DeleteMapping : lire / créer / modifier / supprimer.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/admin/utilisateurs/12).
 * - @RequestBody : le JSON envoyé, lu ici comme un dictionnaire (Map) : body.get("email")...
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 204 = fait, sans contenu.
 * - ResponseStatusException(BAD_REQUEST / CONFLICT) : erreur prévue avec un code 400 ou 409.
 *   Attention : GlobalExceptionHandler attrape toutes les RuntimeException (et celle-ci en fait
 *   partie), donc la réponse réellement envoyée à Angular est 400 avec le message d'erreur.
 */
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

    /*
     * GET /api/admin/dashboard
     * QUI L'APPELLE : features/admin/dashboard-admin, à l'ouverture.
     * FAIT (AdminService.getDashboard) : compte les utilisateurs par rôle, les trajets par
     *   statut (PLANIFIE, EN_COURS, TERMINE), les réservations CONFIRMEE, les billets par
     *   statut, les transactions, les gares, véhicules, chauffeurs et compagnies.
     *   Les revenus = somme des transactions EFFECTUEE uniquement (RG49).
     * RENVOIE : 200 + toutes ces statistiques.
     */
    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard() {
        Map<String, Object> dashboard = adminService.getDashboard();
        return ResponseEntity.ok(dashboard);
    }

    /*
     * GET /api/admin/activites
     * QUI L'APPELLE : features/admin/dashboard-admin (bloc « Activités récentes »).
     * FAIT : renvoie les dernières activités enregistrées par ActiviteService
     *   (inscriptions, connexions, réservations payées...).
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/activites")
    public ResponseEntity<List<Activite>> getRecentesActivites() {
        return ResponseEntity.ok(activiteService.getRecentesActivites());
    }

    // ========== GESTION UTILISATEURS ==========

    /*
     * GET /api/admin/utilisateurs
     * QUI L'APPELLE : features/admin/gestion-utilisateurs (tableau des comptes).
     * FAIT : lit tous les utilisateurs (les 4 rôles) et les transforme en UtilisateurAdminDTO :
     *   on ne renvoie que id, nom, prénom, email, rôle, actif et date de création
     *   (jamais le mot de passe chiffré).
     * RENVOIE : 200 + la liste.
     */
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

    /*
     * PUT /api/admin/utilisateurs/{id}
     * QUI L'APPELLE : features/admin/gestion-utilisateurs (bouton activer / désactiver) et
     *   features/admin/gestion-compagnies-admin (activer / désactiver une compagnie).
     * REÇOIT : l'id dans l'URL + { actif } et éventuellement { nom, prenom }.
     * FAIT :
     *   1. charge l'utilisateur ;
     *   2. RG07 : un administrateur ne peut pas être désactivé ;
     *   3. change seulement les champs présents dans le JSON, puis enregistre.
     *   Un compte désactivé ne peut plus se connecter.
     * RENVOIE : 200 + l'utilisateur modifié.
     * ERREURS : 400 « Utilisateur non trouvé » ou « Un administrateur ne peut pas être désactivé ».
     */
    @PutMapping("/utilisateurs/{id}")
    public ResponseEntity<Utilisateur> updateUtilisateur(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Utilisateur u = utilisateurRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
        // RG07 : on refuse de désactiver un compte administrateur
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

    /*
     * DELETE /api/admin/utilisateurs/{id}
     * QUI L'APPELLE : features/admin/gestion-utilisateurs (bouton « Supprimer »).
     * FAIT : RG07 → si le compte est un administrateur, la suppression est refusée ;
     *   sinon le compte est supprimé.
     * RENVOIE : 204 (fait, sans contenu).
     * ERREURS : 400 « Un administrateur ne peut pas être supprimé ».
     */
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

    /*
     * GET /api/admin/compagnies
     * QUI L'APPELLE : features/admin/gestion-compagnies-admin (tableau des compagnies).
     * FAIT : renvoie toutes les compagnies.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/compagnies")
    public ResponseEntity<List<Compagnie>> getAllCompagnies() {
        return ResponseEntity.ok(compagnieRepository.findAll());
    }

    /*
     * GET /api/admin/compagnies/{id}
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie une compagnie par son identifiant.
     * RENVOIE : 200 + la compagnie. ERREUR : 400 « Compagnie non trouvée ».
     */
    @GetMapping("/compagnies/{id}")
    public ResponseEntity<Compagnie> getCompagnieById(@PathVariable Long id) {
        Compagnie c = compagnieRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Compagnie non trouvée"));
        return ResponseEntity.ok(c);
    }

    /*
     * POST /api/admin/compagnies
     * QUI L'APPELLE : features/admin/gestion-compagnies-admin (formulaire « Ajouter une compagnie »).
     * REÇOIT : nom, prénom (du responsable), email, téléphone, mot de passe, nom de la
     *   compagnie (ex. « Trans Sénégal Express ») et numéro d'agrément.
     * FAIT : RG05 → c'est ici, et seulement ici, qu'un compte COMPAGNIE est créé par l'admin.
     *   Étapes : mot de passe obligatoire, email unique (RG02), téléphone unique (RG03),
     *   puis création du compte avec le rôle COMPAGNIE, actif, mot de passe chiffré (BCrypt).
     * RENVOIE : 200 + la compagnie créée.
     * ERREURS : 400 si le mot de passe manque, si l'email ou le téléphone existe déjà.
     */
    @PostMapping("/compagnies")
    public ResponseEntity<Compagnie> createCompagnie(@RequestBody Map<String, Object> body) {
        String email = (String) body.get("email");
        String telephone = (String) body.get("telephone");
        String motDePasse = (String) body.get("motDePasse");
        if (motDePasse == null || motDePasse.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Le mot de passe est obligatoire");
        }
        // RG02 : email unique (tous rôles confondus)
        if (utilisateurRepository.existsByEmail(email)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Un compte avec cet email existe déjà");
        }
        // RG03 : téléphone unique ; il est d'abord mis au même format (normaliserTelephone)
        // pour que « 77 123 45 67 » et « 771234567 » soient reconnus comme le même numéro
        if (utilisateurRepository.existsByTelephone(sn.transsenegal.entity.Utilisateur.normaliserTelephone(telephone))) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Un compte avec ce numéro de téléphone existe déjà");
        }

        // Création du compte : rôle COMPAGNIE, actif, mot de passe jamais stocké en clair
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

    /*
     * PUT /api/admin/compagnies/{id}
     * QUI L'APPELLE : features/admin/gestion-compagnies-admin (bouton « Modifier »).
     * REÇOIT : l'id dans l'URL + les champs à changer (nom de compagnie, agrément, nom,
     *   prénom, email, téléphone, mot de passe, actif).
     * FAIT : change seulement les champs présents ; le mot de passe n'est changé (et chiffré)
     *   que s'il est rempli. Remarque : ici l'unicité du nouvel email / téléphone n'est pas
     *   revérifiée dans le code.
     * RENVOIE : 200 + la compagnie modifiée.
     * ERREURS : 400 « Compagnie non trouvée ».
     */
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

    /*
     * DELETE /api/admin/compagnies/{id}
     * QUI L'APPELLE : features/admin/gestion-compagnies-admin (bouton « Supprimer »).
     * FAIT : supprime la compagnie par son identifiant.
     * RENVOIE : 204 (fait, sans contenu).
     */
    @DeleteMapping("/compagnies/{id}")
    public ResponseEntity<Void> deleteCompagnie(@PathVariable Long id) {
        compagnieRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}