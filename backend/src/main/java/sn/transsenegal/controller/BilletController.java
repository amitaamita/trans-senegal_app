package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.BilletService;

import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Affiche le billet électronique d'un passager (avec son QR code) après le paiement.
 * Le billet lui-même est créé ailleurs : par PaiementService, juste après un paiement réussi.
 * Préfixe d'URL commun : /api/billets
 * Rôle requis (SecurityConfig) : être connecté (règle générale anyRequest().authenticated()),
 * donc il faut un jeton JWT valide, sinon 401.
 * QUI L'APPELLE : l'écran features/passager/billet (route /passager/billet/:id).
 * DANS LE PARCOURS : recherche → réservation → paiement → ICI le passager voit et
 * télécharge son billet ; il pourra le présenter au contrôle (scan) le jour du départ.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP d'Angular et renvoie la réponse ;
 *   le travail réel est fait par le service (BilletService).
 * - Endpoint : une adresse d'API (URL + méthode HTTP), ex. « GET /api/billets/5 ».
 * - @GetMapping : la fonction répond à une requête GET (lecture).
 * - @PathVariable : la valeur est prise dans l'URL (le « 5 » de /api/billets/5).
 * - ResponseEntity.ok(...) : réponse avec le code HTTP 200 (OK) et le contenu en JSON.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/billets")
@RequiredArgsConstructor
public class BilletController {

    private final BilletService billetService;
    private final AuthService authService;

    /*
     * GET /api/billets/{id}
     * QUI L'APPELLE : l'écran features/passager/billet, à son ouverture.
     * REÇOIT : l'identifiant du billet dans l'URL (ex. /api/billets/12).
     * FAIT : BilletService.afficherBillet charge le billet et sa réservation, puis rassemble
     *   tout ce qu'il faut pour l'affichage : QR code transformé en image (Base64), statut
     *   (VALIDE, UTILISE, EXPIRE...), passager, trajet (ex. Dakar → Saint-Louis), compagnie,
     *   véhicule, numéro de place et montant.
     * RENVOIE : 200 + un objet JSON prêt à afficher.
     * ERREURS : 400 « Billet non trouvé » si l'identifiant n'existe pas, ou « Ce billet ne vous
     *   appartient pas » (un passager ne voit que SES billets) ; 401 sans jeton.
     */
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> afficherBillet(@PathVariable Long id) {
        Utilisateur currentUser = authService.getCurrentUser();
        Map<String, Object> billet = billetService.afficherBillet(id, currentUser.getId());
        return ResponseEntity.ok(billet);
    }

    // Pas de « GET /api/billets/qr/{qrCode} » : elle renvoyait le billet complet (avec le
    // passager) à tout compte connecté. Le contrôle des billets passe par POST /api/controle/scan,
    // limité à la compagnie de l'agent.
}
