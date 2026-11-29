package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.TrajetDTO;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Gare;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.CompagnieRepository;
import sn.transsenegal.repository.GareRepository;
import sn.transsenegal.repository.TrajetRepository;
import sn.transsenegal.repository.VehiculeRepository;
import sn.transsenegal.service.TrajetDisponibiliteService;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Gestion des trajets par l'ADMINISTRATEUR : il voit tous les trajets de toutes les
 * compagnies et peut en créer, modifier ou supprimer. (Une compagnie gère SES trajets
 * dans CompagnieEspaceController, avec plus de contrôles de propriété.)
 * Préfixe d'URL commun : /api/admin/trajets
 * Rôle requis (SecurityConfig) : ADMINISTRATEUR (règle /api/admin/**), sinon 403 (RG09).
 * QUI L'APPELLE : le composant features/admin/gestion-trajets-admin (il existe dans le code
 * mais n'est pas branché dans app.routes.ts).
 * DANS LE PARCOURS : administration / supervision de la plateforme.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP ; ici il travaille directement avec les
 *   repositories et TrajetDisponibiliteService.
 * - Endpoint : une adresse d'API, ex. « POST /api/admin/trajets ».
 * - @GetMapping / @PostMapping / @PutMapping / @DeleteMapping : lire / créer / modifier / supprimer.
 * - @PathVariable : valeur prise dans l'URL (l'id de /api/admin/trajets/9).
 * - @RequestBody + @Valid : le JSON du formulaire devient un TrajetDTO, ses règles sont vérifiées (sinon 400).
 * - @Transactional : toutes les écritures de la méthode réussissent ensemble, ou sont toutes annulées.
 * - ResponseEntity : la réponse (code HTTP + contenu). 200 = OK, 201 = créé, 204 = fait, sans contenu.
 * - Une RuntimeException devient une réponse 400 avec le message (GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/admin/trajets")
@RequiredArgsConstructor
public class TrajetAdminController {

    private final TrajetRepository trajetRepository;
    private final GareRepository gareRepository;
    private final CompagnieRepository compagnieRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final VehiculeRepository vehiculeRepository;
    private final TrajetDisponibiliteService trajetDisponibiliteService;

    /*
     * GET /api/admin/trajets
     * QUI L'APPELLE : features/admin/gestion-trajets-admin (tableau des trajets).
     * FAIT : renvoie tous les trajets de toutes les compagnies.
     * RENVOIE : 200 + la liste.
     */
    @GetMapping
    public ResponseEntity<List<Trajet>> getAllTrajets() {
        return ResponseEntity.ok(trajetRepository.findAll());
    }

    /*
     * GET /api/admin/trajets/{id}
     * QUI L'APPELLE : aucun écran Angular actuel.
     * FAIT : renvoie un trajet par son identifiant.
     * RENVOIE : 200 + le trajet. ERREUR : 400 « Trajet non trouvé ».
     */
    @GetMapping("/{id}")
    public ResponseEntity<Trajet> getTrajetById(@PathVariable Long id) {
        Trajet trajet = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));
        return ResponseEntity.ok(trajet);
    }

    /*
     * POST /api/admin/trajets
     * QUI L'APPELLE : features/admin/gestion-trajets-admin (formulaire « Ajouter »).
     * REÇOIT : gares de départ et d'arrivée, compagnie, véhicule, chauffeur (facultatif),
     *   date, heure, prix, durée, statut (TrajetDTO).
     * FAIT :
     *   1. charge les gares, la compagnie, le chauffeur et le véhicule (erreur si introuvable) ;
     *   2. TrajetDisponibiliteService.verifierDisponibilite : permis du chauffeur valide,
     *      chauffeur disponible et sans autre trajet non terminé (RG21-23), véhicule sans
     *      autre trajet non terminé (RG27) ;
     *   3. crée le trajet : statut PLANIFIE par défaut (RG31) si aucun statut n'est envoyé ;
     *      nombre de places = celui du véhicule (RG28).
     *   Remarque : contrairement à l'espace compagnie, on ne vérifie pas ici que le véhicule
     *   et le chauffeur appartiennent à la compagnie choisie (RG26).
     * RENVOIE : 201 (créé) + le trajet.
     * ERREURS : 403 si pas administrateur ; 400 si élément introuvable, champ invalide ou
     *   règle de disponibilité non respectée.
     */
    @PostMapping
    @Transactional
    public ResponseEntity<Trajet> createTrajet(@Valid @RequestBody TrajetDTO dto) {
        Gare gareDepart = gareRepository.findById(dto.getGareDepartId())
                .orElseThrow(() -> new RuntimeException("Gare de départ non trouvée"));
        Gare gareArrivee = gareRepository.findById(dto.getGareArriveeId())
                .orElseThrow(() -> new RuntimeException("Gare d'arrivée non trouvée"));
        Compagnie compagnie = compagnieRepository.findById(dto.getCompagnieId())
                .orElseThrow(() -> new RuntimeException("Compagnie non trouvée"));
        Chauffeur chauffeur = null;
        if (dto.getChauffeurId() != null) {
            chauffeur = chauffeurRepository.findById(dto.getChauffeurId())
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
        }
        Vehicule vehicule = vehiculeRepository.findById(dto.getVehiculeId())
                .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
        // RG21-23 (chauffeur) et RG27 (véhicule) : refus si l'un d'eux n'est pas libre
        trajetDisponibiliteService.verifierDisponibilite(vehicule.getId(),
            chauffeur != null ? chauffeur.getId() : null, null);

        Trajet trajet = new Trajet();
        trajet.setGareDepart(gareDepart);
        trajet.setGareArrivee(gareArrivee);
        trajet.setDateDepart(dto.getDateDepart());
        trajet.setHeureDepart(dto.getHeureDepart());
        trajet.setPrix(dto.getPrix());
        // RG31 : PLANIFIE par défaut ; RG28 : autant de places que le véhicule
        trajet.setStatut(dto.getStatut() != null ? dto.getStatut() : StatutTrajet.PLANIFIE);
        trajet.setDureeEstimee(dto.getDureeEstimee());
        trajet.setNbPlacesTotal(vehicule.getNbPlaces());
        trajet.setCompagnie(compagnie);
        trajet.setChauffeur(chauffeur);
        trajet.setVehicule(vehicule);

        trajet = trajetRepository.save(trajet);
        return ResponseEntity.status(HttpStatus.CREATED).body(trajet);
    }

    /*
     * PUT /api/admin/trajets/{id}
     * QUI L'APPELLE : features/admin/gestion-trajets-admin (bouton « Modifier »).
     * REÇOIT : l'id dans l'URL + les champs à changer (seuls les champs remplis sont modifiés).
     * FAIT :
     *   1. met à jour gares, date, heure, prix, durée, chauffeur, véhicule si fournis ;
     *   2. si le nouveau statut est TERMINE : terminerTrajet → billets non utilisés EXPIRE (RG33)
     *      et chauffeur libéré ; sinon le statut est simplement remplacé ;
     *   3. si le véhicule change, le nombre de places suit le véhicule (RG28) ;
     *   4. revérifie la disponibilité (RG21-23, RG27) en ignorant le trajet lui-même.
     * RENVOIE : 200 + le trajet modifié.
     * ERREURS : 403 si pas administrateur ; 400 si trajet/gare/chauffeur/véhicule introuvable
     *   ou règle de disponibilité non respectée.
     */
    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<Trajet> updateTrajet(@PathVariable Long id, @Valid @RequestBody TrajetDTO dto) {
        Trajet trajet = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));

        if (dto.getGareDepartId() != null) {
            Gare gareDepart = gareRepository.findById(dto.getGareDepartId())
                    .orElseThrow(() -> new RuntimeException("Gare de départ non trouvée"));
            trajet.setGareDepart(gareDepart);
        }
        if (dto.getGareArriveeId() != null) {
            Gare gareArrivee = gareRepository.findById(dto.getGareArriveeId())
                    .orElseThrow(() -> new RuntimeException("Gare d'arrivée non trouvée"));
            trajet.setGareArrivee(gareArrivee);
        }
        if (dto.getDateDepart() != null) {
            trajet.setDateDepart(dto.getDateDepart());
        }
        if (dto.getHeureDepart() != null) {
            trajet.setHeureDepart(dto.getHeureDepart());
        }
        if (dto.getPrix() != null) {
            trajet.setPrix(dto.getPrix());
        }
        if (dto.getStatut() == StatutTrajet.TERMINE && trajet.getStatut() != StatutTrajet.TERMINE) {
            // Termine le trajet comme la tâche automatique : billets expirés, chauffeur libéré
            trajetDisponibiliteService.terminerTrajet(trajet);
        } else if (dto.getStatut() != null) {
            trajet.setStatut(dto.getStatut());
        }
        if (dto.getDureeEstimee() != null) {
            trajet.setDureeEstimee(dto.getDureeEstimee());
        }
        if (dto.getChauffeurId() != null) {
            Chauffeur chauffeur = chauffeurRepository.findById(dto.getChauffeurId())
                    .orElseThrow(() -> new RuntimeException("Chauffeur non trouvé"));
            trajet.setChauffeur(chauffeur);
        }
        if (dto.getVehiculeId() != null) {
            Vehicule vehicule = vehiculeRepository.findById(dto.getVehiculeId())
                    .orElseThrow(() -> new RuntimeException("Véhicule non trouvé"));
            trajet.setVehicule(vehicule);
            trajet.setNbPlacesTotal(vehicule.getNbPlaces());
        }

        // Revérification RG21-23 et RG27 ; le dernier paramètre (id) exclut ce trajet du contrôle
        trajetDisponibiliteService.verifierDisponibilite(trajet.getVehicule().getId(),
                trajet.getChauffeur() != null ? trajet.getChauffeur().getId() : null, id);

        trajet = trajetRepository.save(trajet);
        return ResponseEntity.ok(trajet);
    }

    /*
     * DELETE /api/admin/trajets/{id}
     * QUI L'APPELLE : features/admin/gestion-trajets-admin (bouton « Supprimer »).
     * FAIT : supprime le trajet s'il existe.
     * RENVOIE : 204 (fait, sans contenu).
     * ERREURS : 403 si pas administrateur ; 400 « Trajet non trouvé ».
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTrajet(@PathVariable Long id) {
        Trajet trajet = trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));
        trajetRepository.delete(trajet);
        return ResponseEntity.noContent().build();
    }
}
