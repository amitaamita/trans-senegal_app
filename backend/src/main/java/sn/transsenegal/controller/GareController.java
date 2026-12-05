package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.GareDTO;
import sn.transsenegal.entity.Gare;
import sn.transsenegal.service.GareService;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Gestion des gares routières (ex. Gare des Baux Maraîchers à Dakar, gare de Saint-Louis).
 * Les gares servent de point de départ et d'arrivée aux trajets, et leurs coordonnées GPS
 * servent à placer les bus sur la carte.
 * Préfixe d'URL commun : /api/gares
 * Rôle requis (SecurityConfig) : lecture (GET) ouverte à tous (permitAll) ; création,
 * modification et suppression réservées à ADMINISTRATEUR (sinon 403).
 * QUI L'APPELLE : features/admin/gestion-gares (gestion complète) et la liste déroulante
 * des gares de features/compagnie/gestion-trajets (création d'un trajet).
 * DANS LE PARCOURS : l'admin crée les gares au départ ; ensuite les compagnies les
 * choisissent pour créer leurs trajets.
 * 
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par GareService.
 * - Endpoint : une adresse d'API, ex. « GET /api/gares ».
 * - @GetMapping / @PostMapping / @PutMapping / @DeleteMapping : lire / créer / modifier / supprimer.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/gares/3) ;
 *   @RequestParam : valeur après le « ? » (ex. /api/gares/search?nom=baux).
 * - @RequestBody + @Valid : le JSON du formulaire devient un GareDTO, et ses règles sont vérifiées (sinon 400).
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 201 = créé, 204 = fait, sans contenu.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 * 
 *  *- @PostMapping indique que cette fonction traite une création ;
     - @RequestBody récupère les informations envoyées par le formulaire ;
     - GareDTO transporte ces informations jusqu’au backend ;
     - le contrôleur délègue le travail à GareSe
 */
@RestController
@RequestMapping("/api/gares")
@RequiredArgsConstructor
public class GareController {

    private final GareService gareService;

    /*
     * GET /api/gares
     * QUI L'APPELLE : features/admin/gestion-gares (tableau des gares) et
     *   features/compagnie/gestion-trajets (liste déroulante départ / arrivée).
     * FAIT : renvoie toutes les gares.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping
    public ResponseEntity<List<Gare>> getAllGares() {
        return ResponseEntity.ok(gareService.getAllGares());
    }

    /*
     * GET /api/gares/{id}
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie une gare par son identifiant.
     * RENVOIE : 200 + la gare. ERREUR : 400 « Gare non trouvée ».
     */
    @GetMapping("/{id}")
    public ResponseEntity<Gare> getGareById(@PathVariable Long id) {
        return ResponseEntity.ok(gareService.getGareById(id));
    }

    /*
     * GET /api/gares/ville/{ville}
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie les gares d'une ville (majuscules/minuscules ignorées), ex. /api/gares/ville/Thiès.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/ville/{ville}")
    public ResponseEntity<List<Gare>> getGaresByVille(@PathVariable String ville) {
        return ResponseEntity.ok(gareService.getGaresByVille(ville));
    }

    /*
     * GET /api/gares/search?nom=...
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie les gares dont le nom contient le texte cherché (majuscules/minuscules ignorées).
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/search")
    public ResponseEntity<List<Gare>> searchGares(@RequestParam String nom) {
        return ResponseEntity.ok(gareService.searchGares(nom));
    }

    /*
     * POST /api/gares   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-gares (formulaire « Ajouter une gare »).
     * REÇOIT : nom, ville, adresse, latitude, longitude (GareDTO).
     * FAIT (GareService.createGare) : refuse une gare qui a déjà le même nom dans la même
     *   ville ; corrige le signe des coordonnées si besoin (au Sénégal la latitude est
     *   positive et la longitude négative) ; enregistre la gare.
     * RENVOIE : 201 (créé) + la gare.
     * ERREURS : 403 si pas administrateur ; 400 si champ invalide ou gare en double.
     */
    @PostMapping
    public ResponseEntity<Gare> createGare(@Valid @RequestBody GareDTO dto) {
        Gare gare = gareService.createGare(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(gare);
    }

    /*
     * PUT /api/gares/{id}   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-gares (bouton « Modifier »).
     * REÇOIT : l'id dans l'URL + nom, ville, adresse, coordonnées.
     * FAIT : remplace les informations de la gare (avec la même correction des coordonnées).
     * RENVOIE : 200 + la gare modifiée.
     * ERREURS : 403 si pas administrateur ; 400 si gare introuvable ou champ invalide.
     */
    @PutMapping("/{id}")
    public ResponseEntity<Gare> updateGare(@PathVariable Long id, @Valid @RequestBody GareDTO dto) {
        return ResponseEntity.ok(gareService.updateGare(id, dto));
    }

    /*
     * DELETE /api/gares/{id}   (administrateur seulement)
     * QUI L'APPELLE : features/admin/gestion-gares (bouton « Supprimer »).
     * FAIT (GareService.deleteGare) : RG12 → si la gare est utilisée comme départ ou arrivée
     *   d'au moins un trajet, la suppression est refusée ; sinon la gare est supprimée.
     * RENVOIE : 204 (fait, sans contenu).
     * ERREURS : 403 si pas administrateur ; 400 « Impossible de supprimer cette gare car elle
     *   est utilisée par des trajets » ou gare introuvable.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteGare(@PathVariable Long id) {
        gareService.deleteGare(id);
        return ResponseEntity.noContent().build();
    }
}
