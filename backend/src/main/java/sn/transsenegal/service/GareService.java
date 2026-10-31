package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.GareDTO;
import sn.transsenegal.entity.Gare;
import sn.transsenegal.repository.GareRepository;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class GareService {

    private final GareRepository gareRepository;

    @Transactional(readOnly = true)
    public List<Gare> getAllGares() {
        return gareRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Gare getGareById(Long id) {
        return gareRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Gare non trouvée avec l'ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Gare> getGaresByVille(String ville) {
        return gareRepository.findByVilleIgnoreCase(ville);
    }

    @Transactional(readOnly = true)
    public List<Gare> searchGares(String nom) {
        return gareRepository.findByNomContainingIgnoreCase(nom);
    }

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