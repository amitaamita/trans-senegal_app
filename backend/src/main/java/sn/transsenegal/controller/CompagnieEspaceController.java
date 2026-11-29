package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.*;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.enums.MoyenPaiement;
import sn.transsenegal.enums.StatutTransaction;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.enums.TypeVehicule;
import sn.transsenegal.repository.*;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.TrajetDisponibiliteService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.util.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'espace complet d'une COMPAGNIE de transport (ex. « Trans Sénégal Express ») :
 * tableau de bord (réservations, revenus), gestion de SES trajets, de SES véhicules,
 * de SES chauffeurs, et liste des réservations payées sur ses trajets.
 * RÈGLE D'OR de ce fichier : la compagnie est TOUJOURS celle du jeton JWT
 * (getCurrentCompagnie()), jamais un identifiant envoyé par la page. Et avant de modifier
 * ou supprimer un trajet, un véhicule ou un chauffeur, on vérifie qu'il appartient bien à
 * cette compagnie (RG15, RG20, RG30). Une compagnie ne peut donc jamais toucher aux données
 * d'une compagnie concurrente.
 * Préfixe d'URL commun : /api/compagnie
 * Rôle requis (SecurityConfig) : COMPAGNIE (règle /api/compagnie/**), sinon 403 (RG09).
 * QUI L'APPELLE : features/compagnie/dashboard-compagnie, features/compagnie/gestion-trajets,
 * features/compagnie/gestion-vehicules, features/compagnie/gestion-chauffeurs,
 * features/compagnie/reservations-compagnie.
 * DANS LE PARCOURS : après sa création par l'admin, la compagnie se connecte, ajoute ses
 * bus, ses chauffeurs, puis crée ses trajets (ex. Dakar → Saint-Louis le 20/12 à 07:00).
 * Les passagers peuvent alors les réserver ; la compagnie suit ensuite ses réservations et revenus.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP envoyées par Angular et renvoie une réponse.
 *   Ici il travaille directement avec les repositories (accès à la base) et TrajetDisponibiliteService.
 * - Endpoint : une adresse d'API, ex. « POST /api/compagnie/trajets ».
 * - @GetMapping / @PostMapping / @PutMapping / @DeleteMapping : lire / créer / modifier / supprimer.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/compagnie/vehicules/4).
 * - @RequestBody : le JSON du formulaire, lu ici comme un dictionnaire (Map) : body.get("prix")...
 * - @Transactional : toutes les écritures de la méthode réussissent ensemble, ou sont toutes annulées.
 * - ResponseEntity : la réponse (code HTTP + contenu). ResponseEntity<?> : le contenu peut
 *   avoir plusieurs formes (succès ou message d'erreur).
 * - Codes HTTP utilisés ici : 200 = OK, 400 = demande refusée (badRequest ou RuntimeException
 *   transformée par GlobalExceptionHandler), 404 = introuvable (notFound, utilisé aussi quand
 *   l'objet appartient à une autre compagnie), 409 = conflit (doublon ou objet déjà utilisé).
 */
@Slf4j
@RestController
@RequestMapping("/api/compagnie")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class CompagnieEspaceController {

    private final AuthService authService;
    private final TrajetRepository trajetRepository;
    private final VehiculeRepository vehiculeRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final GareRepository gareRepository;
    private final ReservationRepository reservationRepository;
    private final TransactionRepository transactionRepository;
    private final PlaceRepository placeRepository;
    private final TrajetDisponibiliteService trajetDisponibiliteService;
    private final PasswordEncoder passwordEncoder;

    // Renvoie la compagnie connectée, à partir du jeton JWT (via AuthService.getCurrentUser).
    // Toutes les méthodes de ce fichier commencent par là : c'est la base des contrôles de propriété.
    // Si le compte connecté n'est pas une compagnie → exception → réponse 400.
    private Compagnie getCurrentCompagnie() {
        Utilisateur u = authService.getCurrentUser();
        if (u instanceof Compagnie c) {
            return c;
        }
        throw new RuntimeException("Utilisateur courant n'est pas une compagnie");
    }

    // ==================== DASHBOARD ====================

    /*
     * GET /api/compagnie/dashboard
     * QUI L'APPELLE : features/compagnie/dashboard-compagnie, à l'ouverture.
     * REÇOIT : rien ; la compagnie vient du jeton JWT.
     * FAIT :
     *   1. prend les réservations CONFIRMEE (payées) des trajets de CETTE compagnie ;
     *   2. les compte mois par mois sur les 6 derniers mois (pour le graphique) ;
     *   3. calcule les revenus = somme des transactions EFFECTUEE seulement (RG49), et compte
     *      combien de paiements ont été faits par Wave et par Orange Money (RG44).
     * RENVOIE : 200 + nom de la compagnie, email, nombre de trajets, de réservations,
     *   revenus, nombre de véhicules, réservations par mois, répartition Wave / Orange Money.
     * ERREURS : 403 si pas COMPAGNIE.
     */
    @GetMapping("/dashboard")
    public ResponseEntity<?> dashboard() {
        // La compagnie vient du jeton JWT : elle ne voit que ses propres chiffres
        Compagnie c = getCurrentCompagnie();
        List<Reservation> confirmees = reservationRepository.findByTrajet_Compagnie_Id(c.getId()).stream()
                .filter(r -> r.getStatut() == StatutReservation.CONFIRMEE)
                .toList();

        // Six derniers mois, du plus ancien au plus récent
        List<Map<String, Object>> parMois = new ArrayList<>();
        java.time.YearMonth courant = java.time.YearMonth.now();
        for (int i = 5; i >= 0; i--) {
            java.time.YearMonth ym = courant.minusMonths(i);
            long nb = confirmees.stream()
                    .filter(r -> r.getDateReservation() != null && java.time.YearMonth.from(r.getDateReservation()).equals(ym))
                    .count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("label", ym.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, Locale.FRENCH));
            m.put("value", nb);
            parMois.add(m);
        }

        // Revenus = paiements réellement effectués, même source que le tableau de bord admin
        BigDecimal revenus = BigDecimal.ZERO;
        long wave = 0, orange = 0;
        for (Transaction t : transactionRepository.findByReservation_Trajet_CompagnieId(c.getId())) {
            if (t.getStatut() != StatutTransaction.EFFECTUEE) continue;
            if (t.getMontant() != null) revenus = revenus.add(t.getMontant());
            if (t.getMoyenPaiement() == MoyenPaiement.WAVE) wave++;
            else if (t.getMoyenPaiement() == MoyenPaiement.ORANGE_MONEY) orange++;
        }

        // Assemblage de la réponse pour les cartes et graphiques du tableau de bord
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("nomCompagnie", c.getNomCompagnie());
        result.put("email", c.getEmail());
        result.put("totalTrajets", trajetRepository.findByCompagnie_Id(c.getId()).size());
        result.put("totalReservations", confirmees.size());
        result.put("revenus", revenus);
        result.put("vehiculesActifs", vehiculeRepository.findByCompagnie_Id(c.getId()).size());
        result.put("reservationsParMois", parMois);
        result.put("paiementWave", wave);
        result.put("paiementOrangeMoney", orange);
        return ResponseEntity.ok(result);
    }

    // ==================== TRAJETS ====================

    /*
     * GET /api/compagnie/trajets
     * QUI L'APPELLE : features/compagnie/gestion-trajets (tableau des trajets).
     * REÇOIT : rien ; la compagnie vient du jeton JWT.
     * FAIT :
     *   1. lit uniquement les trajets de CETTE compagnie (RG30) ;
     *   2. pour chacun, met d'abord le statut à jour selon l'heure (PLANIFIE → EN_COURS au
     *      départ, → TERMINE après départ + durée, avec billets EXPIRE : RG33) ;
     *   3. ajoute la date d'arrivée calculée (départ + durée), les gares, le véhicule, le
     *      plan des places (chaque place réservée ou non) et le chauffeur.
     * RENVOIE : 200 + la liste détaillée.
     * ERREURS : 403 si pas COMPAGNIE.
     */
    @GetMapping("/trajets")
    public ResponseEntity<List<Map<String, Object>>> getTrajets() {
        Compagnie c = getCurrentCompagnie();
        // Seulement les trajets de la compagnie connectée
        List<Trajet> trajets = trajetRepository.findByCompagnie_Id(c.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (Trajet t : trajets) {
            // Mise à jour du statut selon l'heure actuelle (démarré ? terminé ?)
            trajetDisponibiliteService.actualiserStatut(t);
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", t.getId());
            map.put("code", t.getCode());
            map.put("villeDepart", t.getGareDepart() != null ? t.getGareDepart().getVille() : "");
            map.put("villeArrivee", t.getGareArrivee() != null ? t.getGareArrivee().getVille() : "");
            map.put("dateDepart", t.getDateDepart() != null ? t.getDateDepart().toString() : "");
            map.put("dureeEstimee", t.getDureeEstimee());
            map.put("dateArrivee", t.getDateDepart() != null && t.getDureeEstimee() != null
                    ? t.getDateDepart().plusMinutes(t.getDureeEstimee()).toString() : null);
            map.put("prix", t.getPrix());
            map.put("statut", getStatutAffiche(t));
            if (t.getGareDepart() != null) {
                Map<String, Object> gd = new LinkedHashMap<>();
                gd.put("id", t.getGareDepart().getId());
                gd.put("nom", t.getGareDepart().getNom());
                gd.put("ville", t.getGareDepart().getVille());
                map.put("gareDepart", gd);
            }
            if (t.getGareArrivee() != null) {
                Map<String, Object> ga = new LinkedHashMap<>();
                ga.put("id", t.getGareArrivee().getId());
                ga.put("nom", t.getGareArrivee().getNom());
                ga.put("ville", t.getGareArrivee().getVille());
                map.put("gareArrivee", ga);
            }
            if (t.getVehicule() != null) {
                Map<String, Object> v = new LinkedHashMap<>();
                v.put("id", t.getVehicule().getId());
                v.put("immatriculation", t.getVehicule().getImmatriculation());
                v.put("marque", t.getVehicule().getMarque());
                v.put("modele", t.getVehicule().getModele());
                v.put("nbPlaces", t.getVehicule().getNbPlaces());
                v.put("type", t.getVehicule().getType() != null ? t.getVehicule().getType().name() : null);
                map.put("vehicule", v);

                // Plan des places : on note les places prises (payées ou en cours de paiement)
                Set<Long> reservedPlaceIds = new HashSet<>();
                for (Reservation reservation : reservationRepository.findActiveByTrajetId(t.getId(),
                    StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE, LocalDateTime.now())) {
                    if (reservation.getPlace() != null) reservedPlaceIds.add(reservation.getPlace().getId());
                }
                ensurePlacesForVehicule(t.getVehicule());
                List<Map<String, Object>> places = new ArrayList<>();
                for (Place place : placeRepository.findByVehicule_IdOrderByRangeeAscColonneAsc(t.getVehicule().getId())) {
                    Map<String, Object> placeData = new LinkedHashMap<>();
                    placeData.put("numero", place.getNumero());
                    placeData.put("reservee", reservedPlaceIds.contains(place.getId()));
                    places.add(placeData);
                }
                map.put("places", places);
            }
            if (t.getChauffeur() != null) {
                Map<String, Object> ch = new LinkedHashMap<>();
                ch.put("id", t.getChauffeur().getId());
                ch.put("nom", t.getChauffeur().getNom());
                ch.put("prenom", t.getChauffeur().getPrenom());
                ch.put("telephone", t.getChauffeur().getTelephone());
                ch.put("adresse", t.getChauffeur().getAdresse());
                map.put("chauffeur", ch);
            }
            result.add(map);
        }
        return ResponseEntity.ok(result);
    }

    // Crée les places manquantes d'un véhicule (numérotées 1, 2, 3..., 4 places par rangée ;
    // colonnes 1 et 4 = côté fenêtre), pour que le plan du bus soit toujours complet.
    private void ensurePlacesForVehicule(Vehicule vehicule) {
        List<Place> places = placeRepository.findByVehicule_IdOrderByRangeeAscColonneAsc(vehicule.getId());
        for (int i = places.size() + 1; i <= vehicule.getNbPlaces(); i++) {
            Place place = new Place();
            place.setNumero(String.valueOf(i));
            place.setRangee((i - 1) / 4 + 1);
            place.setColonne((i - 1) % 4 + 1);
            place.setEstCoteFenetre(place.getColonne() == 1 || place.getColonne() == 4);
            place.setVehicule(vehicule);
            placeRepository.save(place);
        }
    }

    // Statut montré à l'écran : un trajet encore PLANIFIE dont la date de départ est passée
    // est affiché comme TERMINE.
    private String getStatutAffiche(Trajet trajet) {
        if (trajet.getDateDepart() != null
                && trajet.getDateDepart().isBefore(LocalDateTime.now())
            && trajet.getStatut() == StatutTrajet.PLANIFIE) {
            return StatutTrajet.TERMINE.name();
        }
        return trajet.getStatut() != null ? trajet.getStatut().name() : "PLANIFIE";
    }

    /*
     * POST /api/compagnie/trajets
     * QUI L'APPELLE : features/compagnie/gestion-trajets (formulaire « Nouveau trajet »).
     * EXEMPLE : la compagnie Trans Sénégal Express crée le trajet Dakar → Saint-Louis,
     *   départ le 20/12 à 07:00, durée 240 minutes, prix 5000 F, bus DK-1234-AB, chauffeur Moussa.
     * REÇOIT : gareDepartId, gareArriveeId, dateDepart, dureeEstimee (minutes), prix,
     *   vehiculeId, chauffeurId (facultatif).
     * FAIT :
     *   1. le trajet appartient d'office à la compagnie du jeton JWT et démarre PLANIFIE (RG31) ;
     *   2. RG25 : gares, date, durée et prix sont obligatoires, et la durée doit être > 0 ;
     *   3. RG26 / RG15 : le véhicule doit appartenir à CETTE compagnie ;
     *   4. RG28 : le nombre de places du trajet = le nombre de places du véhicule ;
     *   5. RG26 / RG20 : le chauffeur (s'il est choisi) doit appartenir à CETTE compagnie ;
     *   6. RG21-23 et RG27 : permis valide, chauffeur disponible, chauffeur et véhicule sans
     *      autre trajet non terminé (TrajetDisponibiliteService.verifierDisponibilite) ;
     *   7. enregistrement.
     * RENVOIE : 200 + { id, message : « Trajet créé avec succès » }.
     * ERREURS : 400 (champ obligatoire manquant, durée <= 0, gare / véhicule / chauffeur
     *   introuvable, véhicule ou chauffeur d'une autre compagnie, chauffeur ou véhicule déjà pris).
     */
    @PostMapping("/trajets")
    @Transactional
    public ResponseEntity<?> createTrajet(@RequestBody Map<String, Object> body) {
        // La compagnie propriétaire vient du jeton JWT, jamais du formulaire
        Compagnie c = getCurrentCompagnie();
        Trajet t = new Trajet();
        t.setCompagnie(c);
        // RG31 : tout nouveau trajet est PLANIFIE
        t.setStatut(StatutTrajet.PLANIFIE);

        // RG25 : champs obligatoires (gares, véhicule, date, durée > 0, prix)
        Long gareDepartId = requiredId(body, "gareDepartId", "La gare de départ est obligatoire");
        Long gareArriveeId = requiredId(body, "gareArriveeId", "La gare d'arrivée est obligatoire");
        Long vehiculeId = requiredId(body, "vehiculeId", "Le véhicule est obligatoire");
        t.setGareDepart(gareRepository.findById(gareDepartId)
                .orElseThrow(() -> new RuntimeException("Gare de départ non trouvée")));
        t.setGareArrivee(gareRepository.findById(gareArriveeId)
                .orElseThrow(() -> new RuntimeException("Gare d'arrivée non trouvée")));
        if (body.get("dateDepart") == null || body.get("dateDepart").toString().isBlank()) {
            throw new RuntimeException("La date de départ est obligatoire");
        }
        LocalDateTime dateDepart = LocalDateTime.parse(body.get("dateDepart").toString());
        t.setDateDepart(dateDepart);
        t.setHeureDepart(dateDepart.toLocalTime());
        if (body.get("dureeEstimee") == null || body.get("dureeEstimee").toString().isBlank()) {
            throw new RuntimeException("La durée estimée du trajet est obligatoire");
        }
        int dureeEstimee = Integer.parseInt(body.get("dureeEstimee").toString());
        if (dureeEstimee <= 0) throw new RuntimeException("La durée estimée doit être supérieure à zéro");
        t.setDureeEstimee(dureeEstimee);
        if (body.get("prix") == null || body.get("prix").toString().isBlank()) {
            throw new RuntimeException("Le prix est obligatoire");
        }
        t.setPrix(BigDecimal.valueOf(Double.parseDouble(body.get("prix").toString())));

        // RG26 / RG15 : on vérifie que ce véhicule appartient bien à la compagnie connectée,
        // sinon 400 (impossible d'utiliser le bus d'une compagnie concurrente)
        Vehicule v = vehiculeRepository.findById(vehiculeId)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
        if (v.getCompagnie() == null || !v.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Ce véhicule n'appartient pas à votre compagnie"));
        }
        t.setVehicule(v);
        // RG28 : nombre de places du trajet = nombre de places du véhicule
        t.setNbPlacesTotal(v.getNbPlaces());
        // RG26 / RG20 : le chauffeur choisi (facultatif) doit lui aussi être de cette compagnie
        Long chauffeurId = null;
        if (body.containsKey("chauffeurId") && body.get("chauffeurId") != null && !body.get("chauffeurId").toString().isEmpty()) {
            chauffeurId = Long.valueOf(body.get("chauffeurId").toString());
            Chauffeur chauffeur = chauffeurRepository.findById(chauffeurId)
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
            if (chauffeur.getCompagnie() == null || !chauffeur.getCompagnie().getId().equals(c.getId())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Ce chauffeur n'appartient pas à votre compagnie"));
            }
            t.setChauffeur(chauffeur);
        }
        // RG21-23 (permis valide, chauffeur disponible, un seul trajet non terminé) et
        // RG27 (véhicule sur un seul trajet non terminé) : exception → 400 si non respecté
        trajetDisponibiliteService.verifierDisponibilite(vehiculeId, chauffeurId, null);

        t = trajetRepository.save(t);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", t.getId());
        result.put("message", "Trajet créé avec succès");
        return ResponseEntity.ok(result);
    }

    // Petit outil : lit un identifiant obligatoire dans le JSON ; s'il est vide → erreur 400 avec le message donné
    private Long requiredId(Map<String, Object> body, String key, String message) {
        if (body.get(key) == null || body.get(key).toString().isBlank()) {
            throw new RuntimeException(message);
        }
        return Long.valueOf(body.get(key).toString());
    }

    /*
     * PUT /api/compagnie/trajets/{id}
     * QUI L'APPELLE : features/compagnie/gestion-trajets (bouton « Modifier »).
     * REÇOIT : l'id du trajet dans l'URL + les champs à changer (seuls les champs présents
     *   sont modifiés).
     * FAIT :
     *   1. RG30 : le trajet doit appartenir à la compagnie du jeton JWT, sinon 404 ;
     *   2. RG29 : si le trajet a déjà au moins une réservation, il n'est plus modifiable (409),
     *      pour ne pas changer l'horaire ou le bus d'un passager qui a déjà réservé ;
     *   3. met à jour gares, date, durée (> 0, RG25), prix ;
     *   4. véhicule : doit être de cette compagnie (RG26 / RG15) ; nombre de places recopié (RG28) ;
     *   5. chauffeur : doit être de cette compagnie (RG26 / RG20) ; un champ vide retire le chauffeur ;
     *   6. revérifie RG21-23 et RG27 (en ignorant ce trajet lui-même) puis enregistre.
     * RENVOIE : 200 + { id, message : « Trajet modifié » }.
     * ERREURS : 404 (trajet d'une autre compagnie), 409 (trajet déjà réservé), 400 (durée <= 0,
     *   élément introuvable, véhicule obligatoire, véhicule ou chauffeur d'une autre compagnie,
     *   disponibilité non respectée).
     */
    @PutMapping("/trajets/{id}")
    @Transactional
    public ResponseEntity<?> updateTrajet(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        // RG30 : on vérifie que ce trajet appartient bien à la compagnie connectée ;
        // sinon on répond 404, comme s'il n'existait pas (on ne dévoile rien des autres compagnies)
        Trajet t = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé"));
        if (t.getCompagnie() == null || !t.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.notFound().build();
        }
        // RG29 : un trajet qui a déjà des réservations ne peut plus être modifié par la compagnie
        if (reservationRepository.countByTrajetId(id) > 0) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Ce trajet possède déjà des réservations et ne peut plus être modifié"));
        }

        // Mise à jour champ par champ : seuls les champs envoyés par le formulaire sont changés
        if (body.containsKey("gareDepartId") && body.get("gareDepartId") != null && !body.get("gareDepartId").toString().isEmpty()) {
            Long gid = Long.valueOf(body.get("gareDepartId").toString());
            Gare gare = gareRepository.findById(gid)
                    .orElseThrow(() -> new RuntimeException("Gare de départ non trouvée"));
            t.setGareDepart(gare);
        }
        if (body.containsKey("gareArriveeId") && body.get("gareArriveeId") != null && !body.get("gareArriveeId").toString().isEmpty()) {
            Long gid = Long.valueOf(body.get("gareArriveeId").toString());
            Gare gare = gareRepository.findById(gid)
                    .orElseThrow(() -> new RuntimeException("Gare d'arrivée non trouvée"));
            t.setGareArrivee(gare);
        }
        if (body.containsKey("dateDepart") && body.get("dateDepart") != null && !body.get("dateDepart").toString().isEmpty()) {
            LocalDateTime dateDepart = LocalDateTime.parse(body.get("dateDepart").toString());
            t.setDateDepart(dateDepart);
            t.setHeureDepart(dateDepart.toLocalTime());
        }
        // RG25 : la durée doit rester supérieure à zéro
        if (body.containsKey("dureeEstimee") && body.get("dureeEstimee") != null) {
            int dureeEstimee = Integer.parseInt(body.get("dureeEstimee").toString());
            if (dureeEstimee <= 0) throw new RuntimeException("La durée estimée doit être supérieure à zéro");
            t.setDureeEstimee(dureeEstimee);
        }
        if (body.containsKey("prix")) {
            t.setPrix(BigDecimal.valueOf(Double.parseDouble(body.get("prix").toString())));
        }
        // RG26 / RG15 : nouveau véhicule seulement s'il appartient à la compagnie connectée ; RG28 : places recopiées
        if (body.containsKey("vehiculeId") && body.get("vehiculeId") != null && !body.get("vehiculeId").toString().isEmpty()) {
            Long vid = Long.valueOf(body.get("vehiculeId").toString());
            Vehicule v = vehiculeRepository.findById(vid)
                    .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
            if (v.getCompagnie() == null || !v.getCompagnie().getId().equals(c.getId())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Ce véhicule n'appartient pas à votre compagnie"));
            }
            t.setVehicule(v);
            t.setNbPlacesTotal(v.getNbPlaces());
        } else if (body.containsKey("vehiculeId")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Le véhicule est obligatoire"));
        }
        // RG26 / RG20 : nouveau chauffeur seulement s'il appartient à la compagnie connectée ;
        // si le champ chauffeur est envoyé vide, le trajet n'a plus de chauffeur
        if (body.containsKey("chauffeurId") && body.get("chauffeurId") != null && !body.get("chauffeurId").toString().isEmpty()) {
            Long cid = Long.valueOf(body.get("chauffeurId").toString());
            Chauffeur chauffeur = chauffeurRepository.findById(cid)
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
            if (chauffeur.getCompagnie() == null || !chauffeur.getCompagnie().getId().equals(c.getId())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Ce chauffeur n'appartient pas à votre compagnie"));
            }
            t.setChauffeur(chauffeur);
        } else if (body.containsKey("chauffeurId") && (body.get("chauffeurId") == null || body.get("chauffeurId").toString().isEmpty())) {
            t.setChauffeur(null);
        }

        // RG21-23 et RG27 revérifiées ; le dernier paramètre (id) exclut ce trajet du contrôle
        trajetDisponibiliteService.verifierDisponibilite(
            t.getVehicule().getId(), t.getChauffeur() != null ? t.getChauffeur().getId() : null, id);

        t = trajetRepository.save(t);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", t.getId());
        result.put("message", "Trajet modifié");
        return ResponseEntity.ok(result);
    }

    /*
     * DELETE /api/compagnie/trajets/{id}
     * QUI L'APPELLE : features/compagnie/gestion-trajets (bouton « Supprimer »).
     * FAIT : RG30 → le trajet doit appartenir à la compagnie du jeton JWT, sinon 404 ;
     *   puis il est supprimé.
     * RENVOIE : 200 + { message : « Trajet supprimé » }.
     * ERREURS : 404 (trajet d'une autre compagnie), 400 (trajet introuvable).
     */
    @DeleteMapping("/trajets/{id}")
    public ResponseEntity<?> deleteTrajet(@PathVariable Long id) {
        // Une compagnie ne peut supprimer que ses propres trajets
        Compagnie c = getCurrentCompagnie();
        Trajet t = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé"));
        if (t.getCompagnie() == null || !t.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.notFound().build();
        }
        trajetRepository.delete(t);
        return ResponseEntity.ok(Map.of("message", "Trajet supprimé"));
    }

    // ==================== VEHICULES ====================

    /*
     * GET /api/compagnie/vehicules
     * QUI L'APPELLE : features/compagnie/gestion-vehicules (tableau) et
     *   features/compagnie/gestion-trajets (liste déroulante des véhicules).
     * REÇOIT : rien ; la compagnie vient du jeton JWT.
     * FAIT : RG15 → lit uniquement les véhicules de CETTE compagnie. Pour chacun, calcule
     *   sa disponibilité : « Disponible », « Déjà affecté » (trajet à venir) ou « En cours »
     *   (trajet démarré), et ajoute le chauffeur du trajet en cours ou à venir.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/vehicules")
    public ResponseEntity<List<Map<String, Object>>> getVehicules() {
        // RG15 : seulement les véhicules de la compagnie connectée
        Compagnie c = getCurrentCompagnie();
        List<Vehicule> vehicules = vehiculeRepository.findByCompagnie_Id(c.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (Vehicule v : vehicules) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", v.getId());
            map.put("immatriculation", v.getImmatriculation());
            map.put("marque", v.getMarque());
            map.put("modele", v.getModele());
            map.put("nbPlaces", v.getNbPlaces());
            map.put("type", v.getType() != null ? v.getType().name() : "BUS");
            map.put("annee", v.getAnnee());
            // Disponibilité : le véhicule a-t-il un trajet non terminé ? (même logique que RG27)
            String statut = trajetDisponibiliteService.findAffectationVehicule(v.getId(), null)
                    .map(trajetDisponibiliteService::statutAffectation).orElse("Disponible");
            map.put("statutDisponibilite", statut);
            map.put("disponible", "Disponible".equals(statut));
            trajetPourAfficherSurVehicule(v.getId()).ifPresent(trajet -> {
                if (trajet.getChauffeur() != null) {
                    Map<String, Object> chauffeur = new LinkedHashMap<>();
                    chauffeur.put("id", trajet.getChauffeur().getId());
                    chauffeur.put("nom", trajet.getChauffeur().getNom());
                    chauffeur.put("prenom", trajet.getChauffeur().getPrenom());
                    chauffeur.put("telephone", trajet.getChauffeur().getTelephone());
                    chauffeur.put("adresse", trajet.getChauffeur().getAdresse());
                    chauffeur.put("trajetCode", trajet.getCode());
                    map.put("chauffeur", chauffeur);
                }
            });
            result.add(map);
        }
        return ResponseEntity.ok(result);
    }

    /*
     * POST /api/compagnie/vehicules
     * QUI L'APPELLE : features/compagnie/gestion-vehicules (formulaire « Ajouter », et import
     *   de plusieurs véhicules envoyés un par un).
     * REÇOIT : immatriculation, marque, modèle, nbPlaces, type (BUS...), année.
     * FAIT :
     *   1. l'immatriculation est obligatoire ;
     *   2. RG14 : elle doit être unique dans toute la plateforme (ex. DK-1234-AB), sinon 409 ;
     *   3. le véhicule est rattaché d'office à la compagnie du jeton JWT (RG15), puis enregistré.
     * RENVOIE : 200 + { id, message : « Véhicule créé » }.
     * ERREURS : 400 (immatriculation vide, valeur incorrecte), 409 (immatriculation déjà utilisée).
     */
    @PostMapping("/vehicules")
    public ResponseEntity<?> createVehicule(@RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        String immatriculation = body.get("immatriculation") != null
                ? body.get("immatriculation").toString().trim()
                : "";
        if (immatriculation.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "L'immatriculation est obligatoire"));
        }
        // RG14 : immatriculation unique, sinon 409 (conflit)
        if (vehiculeRepository.existsByImmatriculation(immatriculation)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Cette immatriculation est déjà utilisée"));
        }

        // RG15 : le véhicule appartient à la compagnie connectée (jeton JWT)
        Vehicule v = new Vehicule();
        v.setCompagnie(c);
        v.setImmatriculation(immatriculation);
        if (body.containsKey("marque")) v.setMarque(body.get("marque").toString());
        if (body.containsKey("modele")) v.setModele(body.get("modele").toString());
        if (body.containsKey("nbPlaces")) v.setNbPlaces(Integer.valueOf(body.get("nbPlaces").toString()));
        if (body.containsKey("type") && body.get("type") != null) {
            v.setType(TypeVehicule.valueOf(body.get("type").toString()));
        }
        if (body.containsKey("annee") && body.get("annee") != null) {
            v.setAnnee(Integer.valueOf(body.get("annee").toString()));
        }
        v = vehiculeRepository.save(v);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", v.getId());
        result.put("message", "Véhicule créé");
        return ResponseEntity.ok(result);
    }

    /*
     * PUT /api/compagnie/vehicules/{id}
     * QUI L'APPELLE : features/compagnie/gestion-vehicules (bouton « Modifier »).
     * REÇOIT : l'id dans l'URL + les champs à changer.
     * FAIT :
     *   1. RG15 : le véhicule doit appartenir à la compagnie du jeton JWT, sinon 404 ;
     *   2. RG14 : si l'immatriculation change, la nouvelle ne doit pas être déjà utilisée (409) ;
     *   3. change seulement les champs présents, puis enregistre.
     * RENVOIE : 200 + { id, message : « Véhicule modifié » }.
     * ERREURS : 404 (véhicule d'une autre compagnie), 409 (immatriculation déjà utilisée),
     *   400 (immatriculation vide, véhicule introuvable).
     */
    @PutMapping("/vehicules/{id}")
    public ResponseEntity<?> updateVehicule(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        // RG15 : on vérifie que ce véhicule appartient bien à la compagnie connectée, sinon 404
        Vehicule v = vehiculeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
        if (v.getCompagnie() == null || !v.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.notFound().build();
        }
        if (body.containsKey("immatriculation")) {
            String immatriculation = body.get("immatriculation").toString().trim();
            if (immatriculation.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("message", "L'immatriculation est obligatoire"));
            }
            // RG14 : contrôle de doublon seulement si l'immatriculation a vraiment changé
            if (!immatriculation.equals(v.getImmatriculation())
                    && vehiculeRepository.existsByImmatriculation(immatriculation)) {
                return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                        .body(Map.of("message", "Cette immatriculation est déjà utilisée"));
            }
            v.setImmatriculation(immatriculation);
        }
        if (body.containsKey("marque")) v.setMarque(body.get("marque").toString());
        if (body.containsKey("modele")) v.setModele(body.get("modele").toString());
        if (body.containsKey("nbPlaces")) v.setNbPlaces(Integer.valueOf(body.get("nbPlaces").toString()));
        if (body.containsKey("type") && body.get("type") != null) {
            v.setType(TypeVehicule.valueOf(body.get("type").toString()));
        }
        if (body.containsKey("annee") && body.get("annee") != null) {
            v.setAnnee(Integer.valueOf(body.get("annee").toString()));
        }
        v = vehiculeRepository.save(v);
        return ResponseEntity.ok(Map.of("id", v.getId(), "message", "Véhicule modifié"));
    }

    /*
     * DELETE /api/compagnie/vehicules/{id}
     * QUI L'APPELLE : features/compagnie/gestion-vehicules (bouton « Supprimer »).
     * FAIT :
     *   1. RG15 : le véhicule doit appartenir à la compagnie du jeton JWT, sinon 404 ;
     *   2. RG18 : s'il est affecté à au moins un trajet (passé ou futur), suppression refusée (409),
     *      pour ne pas casser l'historique des trajets et des billets ;
     *   3. sinon il est supprimé.
     * RENVOIE : 200 + { message : « Véhicule supprimé » }.
     * ERREURS : 404 (véhicule d'une autre compagnie), 409 (véhicule affecté), 400 (introuvable).
     */
    @DeleteMapping("/vehicules/{id}")
    public ResponseEntity<?> deleteVehicule(@PathVariable Long id) {
        Compagnie c = getCurrentCompagnie();
        // RG15 : contrôle de propriété, puis RG18 : véhicule affecté à un trajet = non supprimable
        Vehicule vehicule = vehiculeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
        if (vehicule.getCompagnie() == null || !vehicule.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.notFound().build();
        }
        if (trajetRepository.countByVehicule_Id(id) > 0) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Ce véhicule est affecté à un ou plusieurs trajets et ne peut pas être supprimé"));
        }
        vehiculeRepository.delete(vehicule);
        return ResponseEntity.ok(Map.of("message", "Véhicule supprimé"));
    }

    // ==================== CHAUFFEURS ====================

    /*
     * GET /api/compagnie/chauffeurs
     * QUI L'APPELLE : features/compagnie/gestion-chauffeurs (tableau) et
     *   features/compagnie/gestion-trajets (liste déroulante des chauffeurs).
     * REÇOIT : rien ; la compagnie vient du jeton JWT.
     * FAIT : RG20 → lit uniquement les chauffeurs de CETTE compagnie. Pour chacun, calcule
     *   son statut : « En cours » / « Déjà affecté » s'il a un trajet non terminé (RG23),
     *   sinon « Permis expiré » (RG21), sinon « Disponible » ou « Indisponible » (RG22).
     * RENVOIE : 200 + la liste (nom, téléphone, adresse, permis, email, statut).
     */
    @GetMapping("/chauffeurs")
    public ResponseEntity<List<Map<String, Object>>> getChauffeurs() {
        // RG20 : seulement les chauffeurs de la compagnie connectée
        Compagnie c = getCurrentCompagnie();
        List<Chauffeur> chauffeurs = chauffeurRepository.findByCompagnie_Id(c.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (Chauffeur ch : chauffeurs) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", ch.getId());
            map.put("nom", ch.getNom());
            map.put("prenom", ch.getPrenom());
            map.put("telephone", ch.getTelephone());
            map.put("adresse", ch.getAdresse());
            map.put("dateExpirationPermis", ch.getDateExpirationPermis());
            map.put("numeroPermis", ch.getNumeroPermis());
            map.put("email", ch.getEmail());
                String statut = trajetDisponibiliteService.findAffectationChauffeur(ch.getId(), null)
                    .map(trajetDisponibiliteService::statutAffectation)
                    .orElse(trajetDisponibiliteService.permisExpire(ch) ? "Permis expiré"
                        : Boolean.TRUE.equals(ch.getDisponible()) ? "Disponible" : "Indisponible");
                map.put("statutDisponibilite", statut);
                map.put("disponible", "Disponible".equals(statut));
            result.add(map);
        }
        return ResponseEntity.ok(result);
    }

    /*
     * POST /api/compagnie/chauffeurs
     * QUI L'APPELLE : features/compagnie/gestion-chauffeurs (formulaire « Ajouter un chauffeur »).
     * REÇOIT : nom, prénom, téléphone, email, numéro de permis (obligatoires), adresse,
     *   date d'expiration du permis, disponible, mot de passe (facultatifs).
     * FAIT :
     *   1. RG05 / RG20 : c'est la compagnie qui crée le compte de SON chauffeur ; il est
     *      rattaché d'office à la compagnie du jeton JWT ;
     *   2. vérifie les champs obligatoires ;
     *   3. mot de passe chiffré ; s'il n'est pas fourni, mot de passe par défaut « Chauffeur@123 » ;
     *   4. rôle CHAUFFEUR, compte actif ;
     *   5. refuse un email (RG02), un téléphone (RG03) ou un numéro de permis (RG19) déjà
     *      utilisé par un autre chauffeur (409) ;
     *   6. enregistre.
     * RENVOIE : 200 + { id, message : « Chauffeur créé » }.
     * ERREURS : 400 (champ obligatoire manquant), 409 (email, téléphone ou permis en double).
     */
    @PostMapping("/chauffeurs")
    public ResponseEntity<?> createChauffeur(@RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        // RG05 / RG20 : le chauffeur est créé par sa compagnie et lui appartient
        Chauffeur ch = new Chauffeur();
        ch.setCompagnie(c);
        ch.setNom(requiredChauffeurField(body, "nom", "Le nom est obligatoire"));
        ch.setPrenom(requiredChauffeurField(body, "prenom", "Le prénom est obligatoire"));
        ch.setTelephone(requiredChauffeurField(body, "telephone", "Le téléphone est obligatoire"));
        ch.setEmail(requiredChauffeurField(body, "email", "L'email est obligatoire"));
        ch.setAdresse(optionalString(body, "adresse"));
        if (body.containsKey("disponible")) ch.setDisponible(Boolean.valueOf(body.get("disponible").toString()));
        ch.setNumeroPermis(requiredChauffeurField(body, "numeroPermis", "Le numéro de permis est obligatoire"));
        String dateExpiration = optionalString(body, "dateExpirationPermis");
        if (dateExpiration != null) ch.setDateExpirationPermis(LocalDate.parse(dateExpiration));
        // Mot de passe toujours chiffré (BCrypt) ; valeur par défaut si la compagnie n'en donne pas
        String motDePasse = optionalString(body, "motDePasse");
        ch.setMotDePasse(passwordEncoder.encode(motDePasse != null ? motDePasse : "Chauffeur@123"));
        ch.setRole(sn.transsenegal.enums.Role.CHAUFFEUR);
        ch.setActif(true);
        // Doublons refusés avec 409 : RG02 (email), RG03 (téléphone), RG19 (numéro de permis)
        if (chauffeurRepository.existsByEmail(ch.getEmail())) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Un chauffeur avec cet email existe déjà"));
        }
        if (chauffeurRepository.existsByTelephone(ch.getTelephone())) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Un chauffeur avec ce téléphone existe déjà"));
        }
        if (chauffeurRepository.existsByNumeroPermis(ch.getNumeroPermis())) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Un chauffeur avec ce numéro de permis existe déjà"));
        }
        ch = chauffeurRepository.save(ch);
        return ResponseEntity.ok(Map.of("id", ch.getId(), "message", "Chauffeur créé"));
    }

    // Petits outils de lecture du JSON : champ obligatoire (sinon erreur 400) / champ facultatif (null si vide)
    private String requiredChauffeurField(Map<String, Object> body, String key, String message) {
        String value = optionalString(body, key);
        if (value == null) throw new RuntimeException(message);
        return value;
    }

    private String optionalString(Map<String, Object> body, String key) {
        Object value = body.get(key);
        if (value == null || value.toString().isBlank()) return null;
        return value.toString().trim();
    }

    /*
     * PUT /api/compagnie/chauffeurs/{id}
     * QUI L'APPELLE : features/compagnie/gestion-chauffeurs (bouton « Modifier » et bascule
     *   disponible / indisponible).
     * REÇOIT : l'id dans l'URL + les champs à changer.
     * FAIT : RG20 → le chauffeur doit appartenir à la compagnie du jeton JWT, sinon 404 ;
     *   puis change seulement les champs présents (nom, téléphone, adresse, email, permis,
     *   date d'expiration, disponible) et enregistre.
     * RENVOIE : 200 + { id, message : « Chauffeur modifié » }.
     * ERREURS : 404 (chauffeur d'une autre compagnie), 400 (chauffeur introuvable).
     */
    @PutMapping("/chauffeurs/{id}")
    public ResponseEntity<?> updateChauffeur(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        // RG20 : contrôle de propriété (null = chauffeur d'une autre compagnie → 404)
        Chauffeur ch = chauffeurDeLaCompagnie(id);
        if (ch == null) return ResponseEntity.notFound().build();
        if (body.containsKey("nom")) ch.setNom(body.get("nom").toString());
        if (body.containsKey("prenom")) ch.setPrenom(body.get("prenom").toString());
        if (body.containsKey("telephone")) ch.setTelephone(body.get("telephone").toString());
        if (body.containsKey("adresse")) ch.setAdresse(body.get("adresse").toString());
        if (body.containsKey("email")) ch.setEmail(body.get("email").toString());
        if (body.containsKey("dateExpirationPermis")) {
            String dateExpiration = optionalString(body, "dateExpirationPermis");
            ch.setDateExpirationPermis(dateExpiration != null ? LocalDate.parse(dateExpiration) : null);
        }
        if (body.containsKey("disponible")) ch.setDisponible(Boolean.valueOf(body.get("disponible").toString()));
        if (body.containsKey("numeroPermis")) ch.setNumeroPermis(body.get("numeroPermis").toString());
        ch = chauffeurRepository.save(ch);
        return ResponseEntity.ok(Map.of("id", ch.getId(), "message", "Chauffeur modifié"));
    }

    /*
     * DELETE /api/compagnie/chauffeurs/{id}
     * QUI L'APPELLE : features/compagnie/gestion-chauffeurs (bouton « Supprimer »).
     * FAIT : RG20 → le chauffeur doit appartenir à la compagnie du jeton JWT, sinon 404 ;
     *   puis il est supprimé.
     * RENVOIE : 200 + { message : « Chauffeur supprimé » }.
     * ERREURS : 404 (chauffeur d'une autre compagnie), 400 (chauffeur introuvable).
     */
    @DeleteMapping("/chauffeurs/{id}")
    public ResponseEntity<?> deleteChauffeur(@PathVariable Long id) {
        // RG20 : contrôle de propriété avant suppression
        Chauffeur ch = chauffeurDeLaCompagnie(id);
        if (ch == null) return ResponseEntity.notFound().build();
        chauffeurRepository.delete(ch);
        return ResponseEntity.ok(Map.of("message", "Chauffeur supprimé"));
    }

    // RG20 en un seul endroit : utilisée par la modification et la suppression d'un chauffeur.
    // Chauffeur de la compagnie connectée, ou null s'il appartient à une autre compagnie
    private Chauffeur chauffeurDeLaCompagnie(Long id) {
        Compagnie c = getCurrentCompagnie();
        Chauffeur ch = chauffeurRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
        return ch.getCompagnie() != null && ch.getCompagnie().getId().equals(c.getId()) ? ch : null;
    }

    // ==================== RESERVATIONS ====================

    /*
     * GET /api/compagnie/reservations
     * QUI L'APPELLE : features/compagnie/reservations-compagnie (liste des réservations) et
     *   features/compagnie/dashboard-compagnie (dernières réservations).
     * REÇOIT : rien ; la compagnie vient du jeton JWT.
     * FAIT : lit les réservations des trajets de CETTE compagnie uniquement, garde seulement
     *   celles qui sont CONFIRMEE (payées), et les met en forme : code, passager, téléphone,
     *   trajet (ex. « Dakar → Saint-Louis »), date, prix, montant, numéro de place.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping("/reservations")
    public ResponseEntity<List<Map<String, Object>>> getReservations() {
        Compagnie c = getCurrentCompagnie();
        // Seules les réservations confirmées (payées) sont listées, comme sur le tableau de bord
        List<Reservation> reservations = reservationRepository.findByTrajet_Compagnie_Id(c.getId()).stream()
                .filter(r -> r.getStatut() == StatutReservation.CONFIRMEE)
                .toList();
        List<Map<String, Object>> result = new ArrayList<>();
        for (Reservation r : reservations) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", r.getId());
            map.put("code", r.getCode());
            map.put("statut", "CONFIRMEE");
            if (r.getPassager() != null) {
                map.put("passager", r.getPassager().getPrenom() + " " + r.getPassager().getNom());
                map.put("telephone", r.getPassager().getTelephone());
            }
            if (r.getTrajet() != null) {
                map.put("trajetId", r.getTrajet().getId());
                map.put("trajetCode", r.getTrajet().getCode());
                String depart = r.getTrajet().getGareDepart().getVille();
                String arrivee = r.getTrajet().getGareArrivee().getVille();
                map.put("trajet", depart + " → " + arrivee);
                map.put("dateDepart", r.getTrajet().getDateDepart());
                map.put("heureDepart", r.getTrajet().getHeureDepart());
                map.put("prix", r.getTrajet().getPrix());
            }
            map.put("montant", r.getMontantTotal() != null ? r.getMontantTotal() : r.getTrajet().getPrix());
            if (r.getPlace() != null) {
                map.put("place", r.getPlace().getNumero());
            }
            if (r.getDateReservation() != null) {
                map.put("dateReservation", r.getDateReservation().toString());
            }
            result.add(map);
        }
        return ResponseEntity.ok(result);
    }

    // Utilisé par GET /api/compagnie/vehicules : trouve le premier trajet non terminé (avec un
    // chauffeur) de ce véhicule, pour afficher « qui conduit ce bus en ce moment ».
    private Optional<Trajet> trajetPourAfficherSurVehicule(Long vehiculeId) {
        // Seul le chauffeur d'un trajet en cours ou à venir est affiché : un trajet terminé libère le chauffeur
        return trajetRepository.findByVehicule_IdOrderByDateDepartAsc(vehiculeId).stream()
                .filter(trajet -> trajet.getChauffeur() != null)
                .filter(trajetDisponibiliteService::estNonTermine)
                .findFirst();
    }
}