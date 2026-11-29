package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.ChauffeurDTO;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.service.ChauffeurService;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Gestion « globale » des chauffeurs, côté ADMINISTRATEUR (tous les chauffeurs de toutes
 * les compagnies). Attention : une compagnie, elle, gère SES chauffeurs dans
 * CompagnieEspaceController (/api/compagnie/chauffeurs), avec les contrôles de propriété (RG20).
 * Préfixe d'URL commun : /api/chauffeurs
 * Rôle requis (SecurityConfig) : POST, PUT et DELETE réservés à ADMINISTRATEUR (sinon 403) ;
 * les GET demandent seulement d'être connecté.
 * QUI L'APPELLE : le composant features/admin/gestion-chauffeurs-admin et la liste déroulante
 * de features/admin/gestion-trajets-admin (ces deux composants existent dans le code mais
 * ne sont pas branchés dans app.routes.ts).
 * DANS LE PARCOURS : administration de la plateforme, en dehors du parcours passager.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par ChauffeurService.
 * - Endpoint : une adresse d'API, ex. « GET /api/chauffeurs ».
 * - @GetMapping / @PostMapping / @PutMapping / @DeleteMapping : lire / créer / modifier / supprimer.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/chauffeurs/8).
 * - @RequestBody + @Valid : le JSON du formulaire devient un ChauffeurDTO, et ses règles
 *   (@NotBlank...) sont vérifiées ; si une règle échoue → 400.
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 201 = créé, 204 = fait, sans contenu.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/chauffeurs")
@RequiredArgsConstructor
public class ChauffeurController {

    private final ChauffeurService chauffeurService;

    /*
     * GET /api/chauffeurs
     * QUI L'APPELLE : features/admin/gestion-chauffeurs-admin et features/admin/gestion-trajets-admin.
     * FAIT : renvoie tous les chauffeurs, toutes compagnies confondues.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping
    public ResponseEntity<List<Chauffeur>> getAllChauffeurs() {
        return ResponseEntity.ok(chauffeurService.getAllChauffeurs());
    }

    /*
     * GET /api/chauffeurs/{id}
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie un chauffeur par son identifiant.
     * RENVOIE : 200 + le chauffeur. ERREUR : 400 « Chauffeur non trouvé » si l'id n'existe pas.
     */
    @GetMapping("/{id}")
    public ResponseEntity<Chauffeur> getChauffeurById(@PathVariable Long id) {
        return ResponseEntity.ok(chauffeurService.getChauffeurById(id));
    }

    /*
     * GET /api/chauffeurs/disponibles
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie les chauffeurs dont la case « disponible » est cochée.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/disponibles")
    public ResponseEntity<List<Chauffeur>> getChauffeursDisponibles() {
        return ResponseEntity.ok(chauffeurService.getChauffeursDisponibles());
    }

    /*
     * GET /api/chauffeurs/compagnie/{compagnieId}
     * QUI L'APPELLE : aucun écran Angular actuel (la compagnie utilise /api/compagnie/chauffeurs).
     * FAIT : renvoie les chauffeurs DISPONIBLES d'une compagnie donnée.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/compagnie/{compagnieId}")
    public ResponseEntity<List<Chauffeur>> getChauffeursByCompagnie(@PathVariable Long compagnieId) {
        return ResponseEntity.ok(chauffeurService.getChauffeursByCompagnie(compagnieId));
    }

    /*
     * POST /api/chauffeurs   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-chauffeurs-admin (formulaire « Ajouter »).
     * REÇOIT : nom, prénom, email, téléphone, mot de passe, numéro et date d'expiration
     *   du permis, disponibilité, compagnie (ChauffeurDTO).
     * FAIT (ChauffeurService.createChauffeur) : refuse un email déjà pris (RG02), un téléphone
     *   déjà pris (RG03) et un numéro de permis déjà pris (RG19), chiffre le mot de passe,
     *   rattache le chauffeur à la compagnie choisie et l'enregistre.
     * RENVOIE : 201 (créé) + le chauffeur.
     * ERREURS : 403 si pas administrateur ; 400 si champ invalide ou doublon.
     */
    @PostMapping
    public ResponseEntity<Chauffeur> createChauffeur(@Valid @RequestBody ChauffeurDTO dto) {
        Chauffeur chauffeur = chauffeurService.createChauffeur(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(chauffeur);
    }

    /*
     * PUT /api/chauffeurs/{id}   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-chauffeurs-admin (bouton « Modifier » et
     *   bascule disponible / indisponible).
     * REÇOIT : l'id dans l'URL + toutes les informations du chauffeur (ChauffeurDTO).
     * FAIT : mêmes contrôles de doublons que la création (RG02, RG03, RG19), mais seulement
     *   si la valeur a changé ; le mot de passe n'est changé que s'il est rempli.
     * RENVOIE : 200 + le chauffeur modifié.
     * ERREURS : 403 si pas administrateur ; 400 si chauffeur introuvable, champ invalide ou doublon.
     */
    @PutMapping("/{id}")
    public ResponseEntity<Chauffeur> updateChauffeur(@PathVariable Long id, @Valid @RequestBody ChauffeurDTO dto) {
        return ResponseEntity.ok(chauffeurService.updateChauffeur(id, dto));
    }

    /*
     * DELETE /api/chauffeurs/{id}   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-chauffeurs-admin (bouton « Supprimer »).
     * FAIT : supprime le chauffeur.
     * RENVOIE : 204 (fait, sans contenu).
     * ERREURS : 403 si pas administrateur ; 400 si chauffeur introuvable.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteChauffeur(@PathVariable Long id) {
        chauffeurService.deleteChauffeur(id);
        return ResponseEntity.noContent().build();
    }
}
