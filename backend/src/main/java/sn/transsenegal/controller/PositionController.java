package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.PositionDTO;
import sn.transsenegal.entity.PositionBus;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.PositionService;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Suivi GPS des bus en temps réel. Le téléphone du chauffeur envoie régulièrement sa
 * position ; le serveur l'enregistre et la diffuse aussitôt par WebSocket (canal ouvert en
 * continu entre le serveur et les navigateurs) aux passagers et à l'administrateur.
 * Préfixe d'URL commun : /api/position
 * Rôle requis (SecurityConfig) : POST réservé au rôle CHAUFFEUR ; GET ouvert à tous
 * (permitAll), pour que la carte de suivi puisse s'afficher.
 * QUI L'APPELLE : features/chauffeur/gps (envoi, via core/services/websocket.service.ts),
 * features/passager/suivi (suivi d'un bus), features/admin/bus-carte et
 * features/admin/dashboard-admin (carte de tous les bus en route).
 * DANS LE PARCOURS : le jour du départ, quand le chauffeur a démarré le trajet (EN_COURS).
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP d'Angular ; le travail est fait par PositionService.
 * - Endpoint : une adresse d'API, ex. « POST /api/position ».
 * - @PostMapping / @GetMapping : envoi de données (POST) ou lecture (GET).
 * - @RequestBody : le JSON envoyé (latitude, longitude, trajetId) devient un objet PositionDTO.
 * - @Valid : vérifie que ces trois champs sont présents, sinon réponse 400.
 * - @PathVariable : valeur prise dans l'URL (le trajetId de /api/position/trajet/3).
 * - ResponseEntity.ok(...) : réponse HTTP 200 avec le contenu JSON.
 * - JWT : jeton de connexion envoyé par Angular ; c'est lui qui dit qui est le chauffeur.
 */
@RestController
@RequestMapping("/api/position")
@RequiredArgsConstructor
public class PositionController {

    private final PositionService positionService;
    private final AuthService authService;

    /*
     * POST /api/position
     * QUI L'APPELLE : l'écran features/chauffeur/gps (envoi automatique pendant le trajet).
     * REÇOIT : { trajetId, latitude, longitude }.
     * FAIT :
     *   1. l'identité du chauffeur est lue dans le jeton JWT (jamais envoyée par la page) ;
     *   2. PositionService vérifie que ce trajet est bien attribué à CE chauffeur (RG56) :
     *      un chauffeur ne peut pas envoyer la position du bus d'un collègue ;
     *   3. vérifie que le trajet est EN_COURS (sinon le suivi est arrêté) ;
     *   4. enregistre la position puis la diffuse par WebSocket sur /topic/positions/{trajetId}
     *      (écran de suivi du passager) et /topic/positions (carte de l'admin).
     * RENVOIE : 200 + la position enregistrée.
     * ERREURS : 403 si le compte n'est pas CHAUFFEUR (SecurityConfig) ; 400 « Ce trajet ne vous
     *   est pas attribué », « Le suivi GPS est arrêté pour ce trajet » ou champ manquant.
     */
    @PostMapping
    public ResponseEntity<PositionBus> envoyerPosition(@Valid @RequestBody PositionDTO dto) {
        // Le chauffeur est celui du compte connecté (jamais une valeur envoyée par la page)
        Long chauffeurId = authService.getCurrentUser().getId();
        PositionBus position = positionService.envoyerPosition(dto, chauffeurId);
        return ResponseEntity.ok(position);
    }

    /*
     * GET /api/position/trajet/{trajetId}
     * QUI L'APPELLE : features/passager/suivi et features/chauffeur/gps, à l'ouverture,
     *   pour placer le bus sur la carte avant que les positions temps réel n'arrivent.
     * REÇOIT : l'identifiant du trajet dans l'URL.
     * FAIT : lit les 10 dernières positions de ce trajet (de la plus récente à la plus ancienne).
     * RENVOIE : 200 + la liste (vide si le bus n'a encore rien envoyé).
     */
    @GetMapping("/trajet/{trajetId}")
    public ResponseEntity<List<PositionBus>> getPositionsByTrajet(@PathVariable Long trajetId) {
        List<PositionBus> positions = positionService.getPositionsByTrajet(trajetId);
        return ResponseEntity.ok(positions);
    }

    /*
     * GET /api/position/actives
     * QUI L'APPELLE : features/admin/bus-carte et features/admin/dashboard-admin (carte des bus).
     * REÇOIT : rien.
     * FAIT : pour chaque trajet EN_COURS, prend la dernière position connue. Le bus est dit
     *   « en mouvement » si cette position a moins de 10 minutes. S'il n'a encore rien envoyé,
     *   on le place sur sa gare de départ (si la gare a des coordonnées).
     * RENVOIE : 200 + la liste des bus (trajet, villes, compagnie, chauffeur, véhicule, position).
     */
    @GetMapping("/actives")
    public ResponseEntity<List<java.util.Map<String, Object>>> getPositionsActives() {
        return ResponseEntity.ok(positionService.getPositionsActives());
    }
}
