package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import sn.transsenegal.service.ReservationService;

import java.util.List;
import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Outil de maintenance pour l'administrateur : libérer les places d'un trajet qui sont
 * restées bloquées par des réservations jamais payées (par exemple d'anciennes données de test).
 * Préfixe d'URL commun : /api/admin/reservations
 * Rôle requis (SecurityConfig) : ADMINISTRATEUR (règle /api/admin/**), sinon 403.
 * QUI L'APPELLE : aucun écran Angular actuel ; l'adresse s'appelle à la main
 * (par ex. avec Postman) avec un jeton administrateur.
 * DANS LE PARCOURS : hors parcours normal, en cas de besoin de nettoyage.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par ReservationService.
 * - Endpoint : une adresse d'API, ex. « POST /api/admin/reservations/annuler-impayees ».
 * - @PostMapping : répond à une requête POST (une action qui modifie des données).
 * - @RequestParam : valeur prise dans l'URL après le « ? » (ex. ?trajetId=4).
 * - ResponseEntity.ok(...) : réponse HTTP 200 avec le contenu JSON.
 */
@RestController
@RequestMapping("/api/admin/reservations")
@RequiredArgsConstructor
public class ReservationAdminController {

    private final ReservationService reservationService;

    /*
     * POST /api/admin/reservations/annuler-impayees?trajetId=...
     * QUI L'APPELLE : l'administrateur, à la main (pas d'écran Angular).
     * REÇOIT : l'identifiant du trajet.
     * FAIT (ReservationService.annulerAnciennesReservationsImpayees) : parcourt les
     *   réservations CONFIRMEE ou EN_ATTENTE de ce trajet. Celles qui n'ont NI billet NI
     *   transaction EFFECTUEE (donc jamais vraiment payées) passent en ANNULEE et leur
     *   place est libérée. Une réservation réellement payée n'est jamais touchée.
     * RENVOIE : 200 + la liste des réservations annulées (identifiant et numéro de place).
     * ERREURS : 403 si le compte n'est pas administrateur.
     */
    @PostMapping("/annuler-impayees")
    public ResponseEntity<List<Map<String, Object>>> annulerAnciennesReservationsImpayees(
            @RequestParam Long trajetId) {
        return ResponseEntity.ok(reservationService.annulerAnciennesReservationsImpayees(trajetId));
    }
}