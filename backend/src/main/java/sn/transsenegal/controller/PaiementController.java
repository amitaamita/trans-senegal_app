package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.enums.MoyenPaiement;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.PaiementService;

import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Gère le paiement d'une réservation par Wave ou Orange Money (RG44).
 * Le paiement est SIMULÉ : aucun vrai argent ne circule (pas de connexion à l'API Wave
 * ou Orange). Mais tout le reste est réel : transaction enregistrée, réservation
 * confirmée, billet généré.
 * Préfixe d'URL commun : /api/paiement
 * Rôle requis (SecurityConfig) : être connecté (règle générale anyRequest().authenticated()).
 * QUI L'APPELLE : l'écran features/passager/paiement (route /passager/paiement/:reservationId).
 * DANS LE PARCOURS : recherche → choix de la place (réservation provisoire de 10 minutes)
 * → ICI le paiement → affichage du billet.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP d'Angular ; le travail est fait par PaiementService.
 * - Endpoint : une adresse d'API, ex. « POST /api/paiement/simuler ».
 * - @PostMapping : répond à une requête POST (on envoie une action à faire).
 * - @RequestParam : valeur prise dans l'URL après le « ? »
 *   (ex. /api/paiement/simuler?reservationId=7&moyenPaiement=WAVE).
 * - ResponseEntity.ok(...) : réponse HTTP 200 (OK) avec un contenu JSON.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/paiement")
@RequiredArgsConstructor
public class PaiementController {

    private final PaiementService paiementService;
    private final AuthService authService;

    /*
     * POST /api/paiement/simuler?reservationId=...&moyenPaiement=WAVE (ou ORANGE_MONEY)
     * QUI L'APPELLE : l'écran features/passager/paiement, bouton « Payer ».
     * REÇOIT : l'identifiant de la réservation et le moyen de paiement (RG44 : seuls
     *   WAVE et ORANGE_MONEY existent dans l'énumération MoyenPaiement ; une autre
     *   valeur est refusée avec 400).
     * FAIT (PaiementService.simulerPaiement) :
     *   1. la réservation doit encore être EN_ATTENTE et son délai de 10 minutes
     *      ne doit pas être dépassé ;
     *   2. elle ne doit pas être déjà payée ;
     *   3. crée une Transaction au statut EFFECTUEE (c'est elle qui compte dans les revenus, RG49) ;
     *   4. passe la réservation en CONFIRMEE ; si la place a déjà été vendue entre-temps,
     *      la base refuse (index unique trajet + place) ;
     *   5. génère le billet avec son QR code, et marque la place OCCUPEE.
     * RENVOIE : 200 + succes, référence de transaction, identifiant du billet, QR code.
     *   Angular utilise billetId pour ouvrir l'écran du billet.
     * ERREURS : 400 si la réservation est introuvable, n'appartient pas au passager connecté,
     *   est expirée, déjà payée, ou si la place est déjà vendue.
     */
    @PostMapping("/simuler")
    public ResponseEntity<Map<String, Object>> simulerPaiement(
            @RequestParam Long reservationId,
            @RequestParam MoyenPaiement moyenPaiement) {
        Utilisateur currentUser = authService.getCurrentUser();
        Map<String, Object> resultat = paiementService.simulerPaiement(reservationId, moyenPaiement, currentUser.getId());
        return ResponseEntity.ok(resultat);
    }
}
