package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.VehiculeDTO;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.service.VehiculeService;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Gestion « globale » des véhicules (bus, minibus...), côté ADMINISTRATEUR : tous les
 * véhicules de toutes les compagnies. Attention : une compagnie gère SES véhicules dans
 * CompagnieEspaceController (/api/compagnie/vehicules), avec les contrôles de propriété (RG15).
 * Préfixe d'URL commun : /api/vehicules
 * Rôle requis (SecurityConfig) : POST, PUT et DELETE réservés à ADMINISTRATEUR (sinon 403) ;
 * les GET demandent seulement d'être connecté.
 * QUI L'APPELLE : les composants features/admin/gestion-vehicules-admin et
 * features/admin/gestion-trajets-admin (liste déroulante). Ces composants existent dans le
 * code mais ne sont pas branchés dans app.routes.ts.
 * DANS LE PARCOURS : administration de la plateforme, en dehors du parcours passager.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par VehiculeService.
 * - Endpoint : une adresse d'API, ex. « GET /api/vehicules ».
 * - @GetMapping / @PostMapping / @PutMapping / @DeleteMapping : lire / créer / modifier / supprimer.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/vehicules/4).
 * - @RequestBody + @Valid : le JSON du formulaire devient un VehiculeDTO, et ses règles sont vérifiées (sinon 400).
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 201 = créé, 204 = fait, sans contenu.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/vehicules")
@RequiredArgsConstructor
public class VehiculeController {

    private final VehiculeService vehiculeService;

    /*
     * GET /api/vehicules
     * QUI L'APPELLE : features/admin/gestion-vehicules-admin et features/admin/gestion-trajets-admin.
     * FAIT : renvoie tous les véhicules, toutes compagnies confondues.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping
    public ResponseEntity<List<Vehicule>> getAllVehicules() {
        return ResponseEntity.ok(vehiculeService.getAllVehicules());
    }

    /*
     * GET /api/vehicules/{id}
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie un véhicule par son identifiant.
     * RENVOIE : 200 + le véhicule. ERREUR : 400 « Véhicule non trouvé ».
     */
    @GetMapping("/{id}")
    public ResponseEntity<Vehicule> getVehiculeById(@PathVariable Long id) {
        return ResponseEntity.ok(vehiculeService.getVehiculeById(id));
    }

    /*
     * GET /api/vehicules/compagnie/{compagnieId}
     * QUI L'APPELLE : aucun écran Angular actuel (la compagnie utilise /api/compagnie/vehicules).
     * FAIT : renvoie les véhicules d'une compagnie donnée.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/compagnie/{compagnieId}")
    public ResponseEntity<List<Vehicule>> getVehiculesByCompagnie(@PathVariable Long compagnieId) {
        return ResponseEntity.ok(vehiculeService.getVehiculesByCompagnie(compagnieId));
    }

    /*
     * POST /api/vehicules   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-vehicules-admin (formulaire « Ajouter »).
     * REÇOIT : immatriculation, marque, modèle, nombre de places, type, année, compagnie (VehiculeDTO).
     * FAIT (VehiculeService.createVehicule) : RG14 → refuse une immatriculation déjà utilisée
     *   (ex. DK-1234-AB) ; rattache le véhicule à la compagnie choisie ; enregistre.
     * RENVOIE : 201 (créé) + le véhicule.
     * ERREURS : 403 si pas administrateur ; 400 si champ invalide, immatriculation en double
     *   ou compagnie introuvable.
     */
    @PostMapping
    public ResponseEntity<Vehicule> createVehicule(@Valid @RequestBody VehiculeDTO dto) {
        Vehicule vehicule = vehiculeService.createVehicule(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(vehicule);
    }

    /*
     * PUT /api/vehicules/{id}   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-vehicules-admin (bouton « Modifier »).
     * REÇOIT : l'id dans l'URL + toutes les informations du véhicule.
     * FAIT : RG14 → si l'immatriculation change, la nouvelle ne doit pas exister déjà ;
     *   puis remplace les informations du véhicule.
     * RENVOIE : 200 + le véhicule modifié.
     * ERREURS : 403 si pas administrateur ; 400 si véhicule introuvable ou immatriculation en double.
     */
    @PutMapping("/{id}")
    public ResponseEntity<Vehicule> updateVehicule(@PathVariable Long id, @Valid @RequestBody VehiculeDTO dto) {
        return ResponseEntity.ok(vehiculeService.updateVehicule(id, dto));
    }

    /*
     * DELETE /api/vehicules/{id}   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-vehicules-admin (bouton « Supprimer »).
     * FAIT : supprime le véhicule. Remarque : ici le service ne vérifie pas lui-même si le
     *   véhicule est affecté à un trajet ; ce contrôle RG18 est écrit dans
     *   CompagnieEspaceController (suppression par la compagnie).
     * RENVOIE : 204 (fait, sans contenu).
     * ERREURS : 403 si pas administrateur ; 400 si véhicule introuvable.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVehicule(@PathVariable Long id) {
        vehiculeService.deleteVehicule(id);
        return ResponseEntity.noContent().build();
    }
}
