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

    private Compagnie getCurrentCompagnie() {
        Utilisateur u = authService.getCurrentUser();
        if (u instanceof Compagnie c) {
            return c;
        }
        throw new RuntimeException("Utilisateur courant n'est pas une compagnie");
    }

    // ==================== DASHBOARD ====================

    @GetMapping("/dashboard")
    public ResponseEntity<?> dashboard() {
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

    @GetMapping("/trajets")
    public ResponseEntity<List<Map<String, Object>>> getTrajets() {
        Compagnie c = getCurrentCompagnie();
        List<Trajet> trajets = trajetRepository.findByCompagnie_Id(c.getId());
        List<Map<String, Object>> result = new ArrayList<>();
        for (Trajet t : trajets) {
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

    private String getStatutAffiche(Trajet trajet) {
        if (trajet.getDateDepart() != null
                && trajet.getDateDepart().isBefore(LocalDateTime.now())
            && trajet.getStatut() == StatutTrajet.PLANIFIE) {
            return StatutTrajet.TERMINE.name();
        }
        return trajet.getStatut() != null ? trajet.getStatut().name() : "PLANIFIE";
    }

    @PostMapping("/trajets")
    @Transactional
    public ResponseEntity<?> createTrajet(@RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        Trajet t = new Trajet();
        t.setCompagnie(c);
        t.setStatut(StatutTrajet.PLANIFIE);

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

        Vehicule v = vehiculeRepository.findById(vehiculeId)
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
        if (v.getCompagnie() == null || !v.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Ce véhicule n'appartient pas à votre compagnie"));
        }
        t.setVehicule(v);
        t.setNbPlacesTotal(v.getNbPlaces());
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
        trajetDisponibiliteService.verifierDisponibilite(vehiculeId, chauffeurId, null);

        t = trajetRepository.save(t);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", t.getId());
        result.put("message", "Trajet créé avec succès");
        return ResponseEntity.ok(result);
    }

    private Long requiredId(Map<String, Object> body, String key, String message) {
        if (body.get(key) == null || body.get(key).toString().isBlank()) {
            throw new RuntimeException(message);
        }
        return Long.valueOf(body.get(key).toString());
    }

    @PutMapping("/trajets/{id}")
    @Transactional
    public ResponseEntity<?> updateTrajet(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        Trajet t = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé"));
        if (t.getCompagnie() == null || !t.getCompagnie().getId().equals(c.getId())) {
            return ResponseEntity.notFound().build();
        }
        if (reservationRepository.countByTrajetId(id) > 0) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Ce trajet possède déjà des réservations et ne peut plus être modifié"));
        }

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
        if (body.containsKey("dureeEstimee") && body.get("dureeEstimee") != null) {
            int dureeEstimee = Integer.parseInt(body.get("dureeEstimee").toString());
            if (dureeEstimee <= 0) throw new RuntimeException("La durée estimée doit être supérieure à zéro");
            t.setDureeEstimee(dureeEstimee);
        }
        if (body.containsKey("prix")) {
            t.setPrix(BigDecimal.valueOf(Double.parseDouble(body.get("prix").toString())));
        }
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

        trajetDisponibiliteService.verifierDisponibilite(
            t.getVehicule().getId(), t.getChauffeur() != null ? t.getChauffeur().getId() : null, id);

        t = trajetRepository.save(t);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", t.getId());
        result.put("message", "Trajet modifié");
        return ResponseEntity.ok(result);
    }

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

    @GetMapping("/vehicules")
    public ResponseEntity<List<Map<String, Object>>> getVehicules() {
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

    @PostMapping("/vehicules")
    public ResponseEntity<?> createVehicule(@RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
        String immatriculation = body.get("immatriculation") != null
                ? body.get("immatriculation").toString().trim()
                : "";
        if (immatriculation.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "L'immatriculation est obligatoire"));
        }
        if (vehiculeRepository.existsByImmatriculation(immatriculation)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(Map.of("message", "Cette immatriculation est déjà utilisée"));
        }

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

    @PutMapping("/vehicules/{id}")
    public ResponseEntity<?> updateVehicule(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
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

    @DeleteMapping("/vehicules/{id}")
    public ResponseEntity<?> deleteVehicule(@PathVariable Long id) {
        Compagnie c = getCurrentCompagnie();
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

    @GetMapping("/chauffeurs")
    public ResponseEntity<List<Map<String, Object>>> getChauffeurs() {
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

    @PostMapping("/chauffeurs")
    public ResponseEntity<?> createChauffeur(@RequestBody Map<String, Object> body) {
        Compagnie c = getCurrentCompagnie();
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
        String motDePasse = optionalString(body, "motDePasse");
        ch.setMotDePasse(passwordEncoder.encode(motDePasse != null ? motDePasse : "Chauffeur@123"));
        ch.setRole(sn.transsenegal.enums.Role.CHAUFFEUR);
        ch.setActif(true);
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

    @PutMapping("/chauffeurs/{id}")
    public ResponseEntity<?> updateChauffeur(@PathVariable Long id, @RequestBody Map<String, Object> body) {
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

    @DeleteMapping("/chauffeurs/{id}")
    public ResponseEntity<?> deleteChauffeur(@PathVariable Long id) {
        Chauffeur ch = chauffeurDeLaCompagnie(id);
        if (ch == null) return ResponseEntity.notFound().build();
        chauffeurRepository.delete(ch);
        return ResponseEntity.ok(Map.of("message", "Chauffeur supprimé"));
    }

    // Chauffeur de la compagnie connectée, ou null s'il appartient à une autre compagnie
    private Chauffeur chauffeurDeLaCompagnie(Long id) {
        Compagnie c = getCurrentCompagnie();
        Chauffeur ch = chauffeurRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
        return ch.getCompagnie() != null && ch.getCompagnie().getId().equals(c.getId()) ? ch : null;
    }

    // ==================== RESERVATIONS ====================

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

    private Optional<Trajet> trajetPourAfficherSurVehicule(Long vehiculeId) {
        // Seul le chauffeur d'un trajet en cours ou à venir est affiché : un trajet terminé libère le chauffeur
        return trajetRepository.findByVehicule_IdOrderByDateDepartAsc(vehiculeId).stream()
                .filter(trajet -> trajet.getChauffeur() != null)
                .filter(trajetDisponibiliteService::estNonTermine)
                .findFirst();
    }
}