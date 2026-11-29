package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.ReservationDTO;
import sn.transsenegal.dto.ReservationDetailDTO;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.ReservationService;
import sn.transsenegal.security.JwtUtils;
import sn.transsenegal.repository.UtilisateurRepository;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les réservations du PASSAGER : choisir une place (réservation provisoire), voir le détail
 * d'une réservation, voir son historique, et annuler / abandonner une réservation pas encore payée.
 * Une réservation provisoire bloque la place 10 minutes, le temps de payer. Après ce délai,
 * une tâche automatique (ReservationService, toutes les 30 secondes) la passe en EXPIREE.
 * Préfixe d'URL commun : /api/reservations
 * Rôle requis (SecurityConfig) : être connecté (règle générale anyRequest().authenticated()),
 * sauf POST /api/reservations/{id}/abandon ouvert (permitAll) car le jeton est envoyé
 * dans le corps de la requête (voir plus bas).
 * QUI L'APPELLE : features/passager/reservation (choix de la place), features/passager/paiement,
 * features/passager/historique, features/passager/dashboard-passager, et
 * core/services/reservation-hold.service.ts (abandon à la fermeture de la page).
 * DANS LE PARCOURS : recherche d'un trajet → ICI choix de la place → paiement → billet.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; le travail est fait par ReservationService.
 * - Endpoint : une adresse d'API, ex. « POST /api/reservations ».
 * - @GetMapping / @PostMapping / @DeleteMapping : lire / créer / supprimer (ici : annuler).
 * - @RequestBody + @Valid : le JSON envoyé devient un ReservationDTO et ses champs
 *   obligatoires sont vérifiés (sinon 400).
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/reservations/7) ;
 *   @RequestParam : valeur après le « ? ».
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 201 = créé, 204 = fait, sans contenu.
 * - JWT : jeton de connexion. Le passager est TOUJOURS celui du jeton (authService.getCurrentUser()),
 *   jamais un identifiant envoyé par la page : impossible de réserver au nom d'un autre.
 * - Une RuntimeException du service devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/reservations")
@RequiredArgsConstructor
public class ReservationController {

    private final ReservationService reservationService;
    private final ReservationRepository reservationRepository;
    private final AuthService authService;
    private final JwtUtils jwtUtils;
    private final UserDetailsService userDetailsService;
    private final UtilisateurRepository utilisateurRepository;

    /*
     * GET /api/reservations?size=20
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie les premières réservations de la base (20 par défaut, réglable avec size).
     * RENVOIE : 200 + la liste.
     */
    @GetMapping
    public ResponseEntity<List<Reservation>> getAllReservations(@RequestParam(defaultValue = "20") int size) {
        List<Reservation> reservations = reservationRepository.findAll(PageRequest.of(0, size)).getContent();
        return ResponseEntity.ok(reservations);
    }

    /*
     * POST /api/reservations
     * QUI L'APPELLE : features/passager/reservation, quand le passager clique sur une place
     *   libre du plan du bus puis valide.
     * REÇOIT : { trajetId, placeId, moyenPaiement } (ReservationDTO).
     * FAIT (ReservationService.creer) :
     *   1. le passager est celui du jeton JWT ;
     *   2. le trajet doit être PLANIFIE et pas encore parti ;
     *   3. la place doit appartenir au véhicule de ce trajet ;
     *   4. la place ne doit pas être déjà prise (payée ou bloquée par quelqu'un d'autre) ;
     *      la ligne est verrouillée en base pour éviter que deux passagers prennent la même place ;
     *   5. crée la réservation EN_ATTENTE avec une date d'expiration = maintenant + 10 minutes.
     * RENVOIE : 201 (créé) + la réservation ; Angular ouvre ensuite l'écran de paiement.
     * ERREURS : 400 si le compte n'est pas un passager, trajet introuvable / passé / non
     *   réservable, place introuvable ou « Cette place n'est plus disponible ».
     */
    @PostMapping
    public ResponseEntity<Reservation> creerReservation(@Valid @RequestBody ReservationDTO dto) {
        Utilisateur currentUser = authService.getCurrentUser();
        Reservation reservation = reservationService.creer(dto, currentUser.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(reservation);
    }

    /*
     * GET /api/reservations/historique
     * QUI L'APPELLE : features/passager/historique et features/passager/dashboard-passager.
     * REÇOIT : rien ; le passager est celui du jeton JWT.
     * FAIT : renvoie toutes les réservations de CE passager (et seulement les siennes).
     * RENVOIE : 200 + la liste.
     * ERREURS : 401 sans jeton.
     */
    @GetMapping("/historique")
    public ResponseEntity<List<Reservation>> getHistorique() {
        Utilisateur currentUser = authService.getCurrentUser();
        List<Reservation> historique = reservationService.getHistorique(currentUser.getId());
        return ResponseEntity.ok(historique);
    }

    /*
     * GET /api/reservations/{id}
     * QUI L'APPELLE : features/passager/paiement (récapitulatif avant de payer) et
     *   features/passager/reservation.
     * REÇOIT : l'id de la réservation dans l'URL.
     * FAIT : construit un résumé (ReservationDetailDTO) : code, statut, date d'expiration
     *   (pour le compte à rebours de 10 minutes), montant, trajet, gares, compagnie, véhicule, place.
     * RENVOIE : 200 + le résumé.
     * ERREURS : 400 « Réservation non trouvée ».
     */
    @GetMapping("/{id}")
    public ResponseEntity<ReservationDetailDTO> getReservation(@PathVariable Long id) {
        ReservationDetailDTO reservation = reservationService.getReservationDetailById(id);
        return ResponseEntity.ok(reservation);
    }

    /*
     * DELETE /api/reservations/{id}
     * QUI L'APPELLE : aucun écran Angular actuel (l'écran utilise l'abandon ci-dessous).
     * REÇOIT : l'id de la réservation ; le passager est celui du jeton JWT.
     * FAIT (ReservationService.annulerReservationProvisoire) :
     *   RG41 → seul le propriétaire de la réservation peut l'annuler ;
     *   seule une réservation encore EN_ATTENTE (pas payée) peut être annulée ;
     *   elle passe en ANNULEE et la place redevient libre.
     * RENVOIE : 204 (fait, sans contenu).
     * ERREURS : 400 « Cette réservation ne vous appartient pas » ou « n'est plus provisoire ».
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> annulerReservationProvisoire(@PathVariable Long id) {
        Utilisateur currentUser = authService.getCurrentUser();
        reservationService.annulerReservationProvisoire(id, currentUser.getId());
        return ResponseEntity.noContent().build();
    }

    /*
     * POST /api/reservations/{id}/abandon
     * QUI L'APPELLE : core/services/reservation-hold.service.ts, automatiquement quand le
     *   passager ferme ou quitte la page alors que sa réservation n'est pas payée (RG40).
     * POURQUOI UNE ADRESSE SPÉCIALE : à la fermeture de la page, le navigateur utilise
     *   navigator.sendBeacon, qui ne peut pas ajouter l'en-tête Authorization. Le jeton JWT
     *   est donc envoyé comme simple texte dans le corps (consumes = TEXT_PLAIN), et
     *   SecurityConfig ouvre cette adresse (permitAll) : c'est ICI qu'on vérifie le jeton.
     * FAIT :
     *   1. lit l'email dans le jeton et vérifie que le jeton est valide ;
     *   2. annule la réservation provisoire avec les mêmes règles que ci-dessus (RG41 :
     *      seulement le propriétaire, seulement si EN_ATTENTE) ; la place est libérée.
     * RENVOIE : toujours 204, même en cas d'échec : c'est un « meilleur effort ». Si ça
     *   échoue, l'expiration automatique après 10 minutes libère quand même la place.
     */
    @PostMapping(value = "/{id}/abandon", consumes = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<Void> abandonnerReservationAvantFermeture(
            @PathVariable Long id, @RequestBody String token) {
        try {
            String email = jwtUtils.extractUsername(token.trim());
            UserDetails userDetails = userDetailsService.loadUserByUsername(email);
            if (!jwtUtils.validateToken(token.trim(), userDetails)) {
                return ResponseEntity.noContent().build();
            }
            utilisateurRepository.findByEmail(email)
                    .ifPresent(user -> reservationService.annulerReservationProvisoire(id, user.getId()));
        } catch (RuntimeException ignored) {
            // Closing the browser is best-effort; the server expiry remains the fallback.
        }
        return ResponseEntity.noContent().build();
    }
}