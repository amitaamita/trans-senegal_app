package sn.transsenegal.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.TrajetRechercheDTO;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.service.TrajetService;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Lecture des trajets « côté public » : détail d'un trajet, plan des places du bus,
 * listes de trajets. Toutes ces adresses sont en lecture seule.
 * Ce fichier partage le préfixe /api/trajets avec TrajetPublicController (qui contient
 * /disponibles et la recherche en POST utilisée par l'écran de recherche).
 * Préfixe d'URL commun : /api/trajets
 * Rôle requis (SecurityConfig) : aucun (permitAll) : un visiteur peut consulter les trajets.
 * C'est pour cela que les coordonnées du chauffeur sont masquées (méthode masquerContacts).
 * QUI L'APPELLE : features/passager/reservation (détail + plan des places),
 * features/passager/suivi et features/chauffeur/gps (détail du trajet pour la carte),
 * features/compagnie/gestion-trajets (plan des places d'un trajet).
 * DANS LE PARCOURS : après la recherche, quand le passager ouvre un trajet pour choisir sa
 * place, puis pendant le voyage pour le suivi GPS.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par TrajetService.
 * - Endpoint : une adresse d'API, ex. « GET /api/trajets/5/places ».
 * - @GetMapping : répond à une requête GET (lecture).
 * - @PathVariable : valeur prise dans l'URL (le 5 de /api/trajets/5) ;
 *   @RequestParam : valeur après le « ? » (ex. ?statut=EN_COURS).
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 400 = demande incorrecte.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/trajets")
@RequiredArgsConstructor
public class TrajetController {

    private final TrajetService trajetService;
    private final ObjectMapper objectMapper;

    /*
     * GET /api/trajets/recherche?villeDepart=Dakar&villeArrivee=Saint-Louis&dateDepart=2026-12-20
     * QUI L'APPELLE : aucun écran Angular actuel (l'écran de recherche utilise
     *   POST /api/trajets/recherche dans TrajetPublicController).
     * REÇOIT : ville de départ, ville d'arrivée et date, dans l'URL (TrajetRechercheDTO).
     * FAIT (RG34, TrajetService.rechercher) : les trois critères sont obligatoires ; cherche les
     *   trajets PLANIFIE dont les villes correspondent exactement (majuscules ignorées) à cette date.
     * RENVOIE : 200 + la liste, coordonnées du chauffeur masquées.
     * ERREURS : 400 si un des trois critères manque.
     */
    @GetMapping("/recherche")
    public ResponseEntity<List<Map<String, Object>>> rechercherTrajets(TrajetRechercheDTO dto) {
        List<Trajet> trajets = trajetService.rechercher(dto);
        return ResponseEntity.ok(masquerContacts(trajets));
    }

    /*
     * GET /api/trajets/{id}/places
     * QUI L'APPELLE : features/passager/reservation (plan du bus pour choisir sa place) et
     *   features/compagnie/gestion-trajets (voir le remplissage d'un trajet).
     * REÇOIT : l'id du trajet dans l'URL.
     * FAIT (TrajetService.getPlacesByTrajet) : récupère les places du véhicule du trajet (et
     *   crée celles qui manquent, 4 par rangée). Pour chaque place, calcule son statut :
     *   OCCUPEE = payée (réservation CONFIRMEE), RESERVEE = bloquée par un passager en train
     *   de payer (EN_ATTENTE non expirée), LIBRE sinon.
     * RENVOIE : 200 + la liste des places (numéro, rangée, colonne, côté fenêtre, statut).
     * ERREURS : 400 « Trajet non trouvé ».
     */
    @GetMapping("/{id}/places")
    public ResponseEntity<List<Map<String, Object>>> getPlacesByTrajet(@PathVariable Long id) {
        List<Map<String, Object>> places = trajetService.getPlacesByTrajet(id);
        return ResponseEntity.ok(places);
    }

    /*
     * GET /api/trajets/{id}
     * QUI L'APPELLE : features/passager/reservation, features/passager/suivi et features/chauffeur/gps.
     * REÇOIT : l'id du trajet dans l'URL.
     * FAIT : charge le trajet puis masque les coordonnées du chauffeur (on ne garde que
     *   son id, son prénom et son nom).
     * RENVOIE : 200 + le trajet (gares, compagnie, véhicule, prix, horaires...).
     * ERREURS : 400 « Trajet non trouvé ».
     */
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getTrajetById(@PathVariable Long id) {
        Trajet trajet = trajetService.getTrajetById(id);
        return ResponseEntity.ok(masquerContacts(trajet));
    }

    /*
     * GET /api/trajets
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie tous les trajets, coordonnées du chauffeur masquées.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAllTrajets() {
        return ResponseEntity.ok(masquerContacts(trajetService.getAllTrajets()));
    }

    /*
     * GET /api/trajets?statut=PLANIFIE (ou EN_COURS, TERMINE...)
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie les trajets qui ont ce statut, coordonnées du chauffeur masquées.
     *   (params = "statut" : Spring choisit cette méthode seulement si ?statut= est présent.)
     * RENVOIE : 200 + la liste ; 400 si le statut n'existe pas.
     */
    @GetMapping(params = "statut")
    public ResponseEntity<List<Map<String, Object>>> getTrajetsByStatut(@RequestParam String statut) {
        try {
            sn.transsenegal.enums.StatutTrajet statutEnum = sn.transsenegal.enums.StatutTrajet.valueOf(statut);
            return ResponseEntity.ok(masquerContacts(trajetService.getTrajetsByStatut(statutEnum)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        }
    }

    /*
     * GET /api/trajets/actifs
     * QUI L'APPELLE : aucun écran Angular actuel (les cartes utilisent GET /api/position/actives).
     * FAIT : pour chaque trajet EN_COURS, renvoie les villes, la dernière position GPS connue,
     *   le chauffeur (id, nom, prénom) et la compagnie.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/actifs")
    public ResponseEntity<List<Map<String, Object>>> getActiveBuses() {
        return ResponseEntity.ok(trajetService.getActiveBusesWithPositions());
    }

    // Ces routes sont accessibles aux passagers : on ne garde que l'identité du chauffeur,
    // sans ses coordonnées (téléphone, email, adresse, permis).
    private List<Map<String, Object>> masquerContacts(List<Trajet> trajets) {
        return trajets.stream().map(this::masquerContacts).toList();
    }

    private Map<String, Object> masquerContacts(Trajet trajet) {
        Map<String, Object> map = objectMapper.convertValue(trajet, new TypeReference<LinkedHashMap<String, Object>>() {});
        if (map.get("chauffeur") instanceof Map<?, ?> chauffeur) {
            Map<String, Object> chauffeurPublic = new LinkedHashMap<>();
            chauffeurPublic.put("id", chauffeur.get("id"));
            chauffeurPublic.put("prenom", chauffeur.get("prenom"));
            chauffeurPublic.put("nom", chauffeur.get("nom"));
            map.put("chauffeur", chauffeurPublic);
        }
        return map;
    }
}
