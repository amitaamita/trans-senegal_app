package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.GareDTO;
import sn.transsenegal.entity.Gare;
import sn.transsenegal.repository.GareRepository;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service gère les gares routières : liste, recherche par ville ou par nom,
 * création, modification, suppression.
 * Chaque gare a un nom, une ville, une adresse et des coordonnées GPS (pour la carte).
 * QUI L'APPELLE : GareController (/api/gares), depuis l'écran de gestion des gares
 *   de l'administrateur et partout où l'appli a besoin de la liste des gares.
 * DANS LE PARCOURS : au tout début, l'admin crée les gares ; elles servent ensuite de départ
 *   et d'arrivée aux trajets que le passager recherche.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GareService {

    private final GareRepository gareRepository;

    // Toutes les gares.
    @Transactional(readOnly = true)
    public List<Gare> getAllGares() {
        return gareRepository.findAll();
    }

    // Une gare par son id, sinon « Gare non trouvée avec l'ID: ... ».
    @Transactional(readOnly = true)
    public Gare getGareById(Long id) {
        return gareRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Gare non trouvée avec l'ID: " + id));
    }

    // Les gares d'une ville, sans tenir compte des majuscules ("dakar" = "Dakar").
    @Transactional(readOnly = true)
    public List<Gare> getGaresByVille(String ville) {
        return gareRepository.findByVilleIgnoreCase(ville);
    }

    // Les gares dont le nom contient le texte tapé, sans tenir compte des majuscules.
    @Transactional(readOnly = true)
    public List<Gare> searchGares(String nom) {
        return gareRepository.findByNomContainingIgnoreCase(nom);
    }

    /**
     * Corrige les erreurs de signe fréquentes sur les coordonnées GPS avant de les enregistrer.
     * Au Sénégal, la latitude est positive (Nord) et la longitude négative (Ouest).
     * Ex. si on saisit pour Dakar la longitude 17.44 au lieu de -17.44, on la remet à -17.44 ;
     * sinon la gare apparaîtrait sur la carte très loin du Sénégal. Pareil pour une latitude négative.
     * Une valeur absente (null) n'est pas touchée : l'ancienne valeur reste.
     */
    private void normalizeCoordonnees(Gare gare, Double lat, Double lng) {
        if (lat != null) {
            // Au Sénégal, la latitude est comprise entre ~12°N et ~17°N (positive)
            if (lat < 0 && Math.abs(lat) >= 11 && Math.abs(lat) <= 18) {
                lat = Math.abs(lat);
            }
            gare.setLatitude(lat);
        }
        if (lng != null) {
            // Au Sénégal, la longitude est comprise entre ~-18°W et ~-11°W (négative)
            if (lng > 0 && lng >= 11 && lng <= 18) {
                lng = -Math.abs(lng);
            }
            gare.setLongitude(lng);
        }
    }

    /**
     * Crée une gare. Reçoit : le formulaire (nom, ville, adresse, latitude, longitude).
     * Renvoie : la gare créée.
     * RG11 : refuse une gare qui a le même nom dans la même ville, avec le message
     * « Une gare avec ce nom existe déjà dans cette ville ». Deux villes différentes
     * peuvent en revanche avoir chacune une gare du même nom.
     */
    @Transactional
    public Gare createGare(GareDTO dto) {
        if (gareRepository.findByNomAndVille(dto.getNom(), dto.getVille()).isPresent()) {
            throw new RuntimeException("Une gare avec ce nom existe déjà dans cette ville");
        }

        Gare gare = new Gare();
        gare.setNom(dto.getNom());
        gare.setVille(dto.getVille());
        gare.setAdresse(dto.getAdresse());
        normalizeCoordonnees(gare, dto.getLatitude(), dto.getLongitude());

        gare = gareRepository.save(gare);
        log.info("Gare créée: {} à {}", gare.getNom(), gare.getVille());
        return gare;
    }

    /**
     * Modifie une gare (nom, ville, adresse, coordonnées corrigées comme à la création).
     * Remarque : dans cette méthode, la règle RG11 (nom unique dans la ville) n'est pas revérifiée.
     */
    @Transactional
    public Gare updateGare(Long id, GareDTO dto) {
        Gare gare = getGareById(id);
        gare.setNom(dto.getNom());
        gare.setVille(dto.getVille());
        gare.setAdresse(dto.getAdresse());
        normalizeCoordonnees(gare, dto.getLatitude(), dto.getLongitude());

        gare = gareRepository.save(gare);
        log.info("Gare mise à jour: {}", gare.getNom());
        return gare;
    }

    /**
     * Supprime une gare.
     * RG12 : si au moins un trajet part de cette gare ou y arrive, on refuse avec le message
     * « Impossible de supprimer cette gare car elle est utilisée par des trajets ».
     * Sinon ces trajets se retrouveraient sans gare de départ ou d'arrivée.
     */
    @Transactional
    public void deleteGare(Long id) {
        Gare gare = getGareById(id);
        if (!gare.getTrajetsDepart().isEmpty() || !gare.getTrajetsArrivee().isEmpty()) {
            throw new RuntimeException("Impossible de supprimer cette gare car elle est utilisée par des trajets");
        }
        gareRepository.delete(gare);
        log.info("Gare supprimée: {}", gare.getNom());
    }
}