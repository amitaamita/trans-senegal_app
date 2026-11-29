package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.TrajetRepository;
import sn.transsenegal.service.PositionService;
import sn.transsenegal.service.TrajetDisponibiliteService;

import java.util.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'espace personnel du CHAUFFEUR : voir les trajets qui lui sont affectés, démarrer un
 * trajet (EN_COURS) et le terminer (TERMINE).
 * Préfixe d'URL commun : /api/chauffeur
 * Rôle requis (SecurityConfig) : CHAUFFEUR (règle /api/chauffeur/**), sinon 403 (RG09).
 * QUI L'APPELLE : features/chauffeur/dashboard-chauffeur et features/chauffeur/mes-trajets.
 * DANS LE PARCOURS : le chauffeur se connecte, voit son trajet du jour (ex. Dakar → Thiès),
 * clique « Démarrer » (le GPS part alors depuis features/chauffeur/gps), puis « Terminer ».
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP envoyées par Angular et renvoie une réponse.
 * - Endpoint : une adresse d'API, ex. « GET /api/chauffeur/mes-trajets ».
 * - @GetMapping / @PutMapping : lire / modifier.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/chauffeur/trajets/5/statut).
 * - @RequestBody : le JSON envoyé, ici { "statut": "EN_COURS" }.
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 403 = interdit.
 * - Authentication : l'identité de la personne connectée, lue par Spring dans le jeton JWT.
 *   authentication.getName() donne son email. On ne fait jamais confiance à un id envoyé par la page.
 */
@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/chauffeur")
@RequiredArgsConstructor
public class ChauffeurEspaceController {

    private final ChauffeurRepository chauffeurRepository;
    private final TrajetRepository trajetRepository;
    private final PositionService positionService;
    private final TrajetDisponibiliteService trajetDisponibiliteService;

    /*
     * GET /api/chauffeur/mes-trajets
     * QUI L'APPELLE : features/chauffeur/dashboard-chauffeur et features/chauffeur/mes-trajets.
     * REÇOIT : rien ; l'identité vient du jeton JWT (paramètre Authentication).
     * FAIT : retrouve le chauffeur grâce à son email, puis lit uniquement les trajets
     *   où il est affecté. Un chauffeur ne voit donc jamais les trajets d'un collègue.
     * RENVOIE : 200 + une liste simple (id, ville de départ, ville d'arrivée, date, heure, statut).
     *   Liste vide si le compte n'est pas trouvé comme chauffeur.
     */
    @GetMapping("/mes-trajets")
    public ResponseEntity<List<Map<String, Object>>> getMesTrajets(Authentication authentication) {
        String email = authentication.getName();
        Optional<Chauffeur> chauffeurOpt = chauffeurRepository.findByEmail(email);

        if (chauffeurOpt.isEmpty()) {
            return ResponseEntity.ok(Collections.emptyList());
        }

        Chauffeur chauffeur = chauffeurOpt.get();
        List<Trajet> trajets = trajetRepository.findByChauffeur_Id(chauffeur.getId());

        // On ne renvoie que les champs utiles à l'écran du chauffeur
        List<Map<String, Object>> result = new ArrayList<>();
        for (Trajet t : trajets) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", t.getId());
            map.put("villeDepart", t.getGareDepart() != null ? t.getGareDepart().getVille() : "");
            map.put("villeArrivee", t.getGareArrivee() != null ? t.getGareArrivee().getVille() : "");
            map.put("dateDepart", t.getDateDepart() != null ? t.getDateDepart().toString() : "");
            map.put("heureDepart", t.getHeureDepart() != null ? t.getHeureDepart().toString() : "");
            map.put("statut", t.getStatut() != null ? t.getStatut().name() : "");
            result.add(map);
        }

        return ResponseEntity.ok(result);
    }

    /*
     * PUT /api/chauffeur/trajets/{id}/statut
     * QUI L'APPELLE : features/chauffeur/dashboard-chauffeur et features/chauffeur/mes-trajets,
     *   boutons « Démarrer » (statut EN_COURS) et « Terminer » (statut TERMINE).
     * REÇOIT : l'id du trajet dans l'URL et { "statut": "EN_COURS" } ou { "statut": "TERMINE" }.
     * FAIT :
     *   1. retrouve le chauffeur connecté grâce au jeton JWT ;
     *   2. vérifie que le trajet existe ET qu'il est affecté à CE chauffeur ;
     *   3. EN_COURS → le trajet démarre (le suivi GPS devient possible) ;
     *      TERMINE → TrajetDisponibiliteService.terminerTrajet : statut TERMINE, billets non
     *      utilisés passés à EXPIRE (RG33), chauffeur de nouveau disponible ; puis envoi du
     *      signal « STOPPED » par WebSocket pour arrêter le suivi sur les cartes (RG59).
     * RENVOIE : 200 + { id, statut }.
     * ERREURS : 403 si le compte n'est pas un chauffeur, si le trajet n'existe pas ou s'il
     *   est affecté à un autre chauffeur.
     */
    @PutMapping("/trajets/{id}/statut")
    public ResponseEntity<Map<String, Object>> updateStatut(@PathVariable Long id, @RequestBody Map<String, String> body) {
        // L'identité vient du jeton JWT (contexte de sécurité), jamais de la page
        String email = null;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) email = auth.getName();

        Optional<Chauffeur> chauffeurOpt = chauffeurRepository.findByEmail(email);
        if (chauffeurOpt.isEmpty()) {
            return ResponseEntity.status(403).build();
        }

        // Contrôle de propriété : on vérifie que ce trajet est bien affecté au chauffeur connecté,
        // sinon 403 (un chauffeur ne peut pas démarrer ou terminer le trajet d'un collègue)
        Trajet t = trajetRepository.findById(id).orElse(null);
        if (t == null || !t.getChauffeur().getId().equals(chauffeurOpt.get().getId())) {
            return ResponseEntity.status(403).build();
        }

        String nouveauStatut = body.get("statut");
        if ("EN_COURS".equals(nouveauStatut)) {
            t.setStatut(sn.transsenegal.enums.StatutTrajet.EN_COURS);
        } else if ("TERMINE".equals(nouveauStatut)) {
            // Fin du trajet : billets non utilisés → EXPIRE (RG33), chauffeur libéré,
            // puis signal STOPPED envoyé aux cartes de suivi (RG59)
            trajetDisponibiliteService.terminerTrajet(t);
            positionService.signalerArret(id);
        }
        trajetRepository.save(t);

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", t.getId());
        map.put("statut", t.getStatut().name());
        return ResponseEntity.ok(map);
    }
}