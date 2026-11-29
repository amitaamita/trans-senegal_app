package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.ControleService;

import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Contrôle des billets à l'embarquement. L'agent de la compagnie scanne le QR code du
 * billet avec la caméra, ou tape le code du billet à la main (RG55), et le serveur
 * répond : billet valide, déjà utilisé, expiré, annulé, ou billet d'une autre compagnie.
 * Préfixe d'URL commun : /api/controle
 * Rôle requis (SecurityConfig) : être connecté (règle générale anyRequest().authenticated()).
 * Le contrôle du rôle se fait ICI dans le code : seule une compagnie (ou un chauffeur
 * rattaché à une compagnie) peut contrôler.
 * QUI L'APPELLE : l'écran features/compagnie/scan (route /compagnie/scan).
 * DANS LE PARCOURS : le jour du départ, quand le passager monte dans le bus avec son billet.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par ControleService.
 * - Endpoint : une adresse d'API, ex. « POST /api/controle/scan ».
 * - @PostMapping : répond à une requête POST (action qui peut modifier des données :
 *   ici le billet passe à UTILISE).
 * - @RequestParam : valeur dans l'URL après le « ? » ; @RequestBody : valeur dans le JSON envoyé.
 *   « required = false » veut dire : facultatif.
 * - ResponseEntity.ok(...) : réponse HTTP 200 avec le résultat en JSON.
 * - JWT : jeton de connexion ; c'est lui qui dit quelle compagnie fait le contrôle.
 * - Une exception levée ici devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/controle")
@RequiredArgsConstructor
public class ControleController {

    private final ControleService controleService;
    private final AuthService authService;

    /*
     * POST /api/controle/scan
     * QUI L'APPELLE : l'écran features/compagnie/scan, après lecture du QR code par la
     *   caméra ou saisie manuelle du code (Angular envoie { "qrCode": "..." }).
     * REÇOIT : le code, soit dans l'URL (?qrCode=...), soit dans le JSON (champ qrCode).
     * FAIT :
     *   1. récupère le code et refuse un code vide ;
     *   2. trouve la compagnie qui contrôle à partir du jeton JWT ;
     *   3. ControleService cherche le billet (texte du QR, code du billet ou code de la
     *      réservation : RG55), vérifie que le trajet appartient à cette compagnie (RG50),
     *      puis applique le résultat : VALIDE → le billet passe à UTILISE ; UTILISE → « déjà
     *      utilisé le jj/mm/aaaa à hh:mm » ; EXPIRE ou ANNULE → refusé ;
     *   4. chaque contrôle est enregistré (ControleBillet) : c'est l'historique des scans.
     * RENVOIE : 200 + valide (vrai/faux), statut, message, passager, trajet, numéro de place.
     *   Un billet d'une autre compagnie renvoie aussi 200, avec statut AUTRE_COMPAGNIE
     *   et sans les informations du passager.
     * ERREURS : 400 si le code est vide, si le billet est introuvable, ou si le compte
     *   n'est pas une compagnie.
     */
    @PostMapping("/scan")
    public ResponseEntity<Map<String, Object>> scannerQrCode(
            @RequestParam(required = false) String qrCode,
            @RequestBody(required = false) Map<String, Object> body) {
        // Étape 1 : on prend le code dans l'URL, sinon dans le JSON envoyé par l'écran de scan
        String code = qrCode;
        if ((code == null || code.isBlank()) && body != null && body.containsKey("qrCode")) {
            code = String.valueOf(body.get("qrCode"));
        }
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("Le code QR ou code billet est obligatoire");
        }

        // La compagnie qui contrôle est toujours celle du compte connecté (jamais une valeur envoyée par la page)
        Long compagnieId = null;
        Utilisateur currentUser = authService.getCurrentUser();
        if (currentUser instanceof Compagnie c) {
            compagnieId = c.getId();
        } else if (currentUser instanceof Chauffeur ch && ch.getCompagnie() != null) {
            compagnieId = ch.getCompagnie().getId();
        }
        // Un passager ou un administrateur n'a pas de compagnie : contrôle refusé (RG50)
        if (compagnieId == null) {
            throw new RuntimeException("Seule une compagnie de transport peut contrôler les billets");
        }

        // Le service fait la vérification complète (billet, compagnie du trajet, statut) et l'historique
        Map<String, Object> resultat = controleService.scannerQrCode(code.trim(), compagnieId);
        return ResponseEntity.ok(resultat);
    }
}
