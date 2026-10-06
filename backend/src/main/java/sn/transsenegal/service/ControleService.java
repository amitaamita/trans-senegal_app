package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.ControleBillet;
import sn.transsenegal.enums.ResultatControle;
import sn.transsenegal.enums.StatutBillet;
import sn.transsenegal.repository.BilletRepository;
import sn.transsenegal.repository.CompagnieRepository;
import sn.transsenegal.repository.ControleBilletRepository;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ControleService {

    private final BilletRepository billetRepository;
    private final CompagnieRepository compagnieRepository;
    private final ControleBilletRepository controleBilletRepository;

    @Transactional
    public Map<String, Object> scannerQrCode(String qrCode, Long compagnieId) {
        Compagnie compagnie = compagnieRepository.findById(compagnieId)
                .orElseThrow(() -> new RuntimeException("Compagnie non trouvée avec l'ID: " + compagnieId));

        Billet billet = billetRepository.findByQrCode(qrCode)
                .orElseThrow(() -> new RuntimeException("Billet non trouvé pour ce QR code"));

        ControleBillet controle = new ControleBillet();
        controle.setDateControle(LocalDateTime.now());
        controle.setBillet(billet);
        controle.setCompagnie(compagnie);

        Map<String, Object> resultat = new HashMap<>();

        switch (billet.getStatut()) {
            case VALIDE -> {
                controle.setResultat(ResultatControle.VALIDE);
                controle.setMessage("Billet valide. Bon voyage !");
                resultat.put("valide", true);

                billet.setStatut(StatutBillet.UTILISE);
                billet.setDateValidation(LocalDateTime.now());
                billetRepository.save(billet);
            }
            case UTILISE -> {
                controle.setResultat(ResultatControle.DEJA_UTILISE);
                controle.setMessage("Ce billet a déjà été utilisé le " + billet.getDateValidation());
                resultat.put("valide", false);
                resultat.put("dejaUtilise", true);
            }
            case EXPIRE -> {
                controle.setResultat(ResultatControle.INVALIDE);
                controle.setMessage("Ce billet est expiré");
                resultat.put("valide", false);
                resultat.put("expire", true);
            }
            case ANNULE -> {
                controle.setResultat(ResultatControle.INVALIDE);
                controle.setMessage("Ce billet a été annulé");
                resultat.put("valide", false);
                resultat.put("annule", true);
            }
        }

        controleBilletRepository.save(controle);

        resultat.put("controleId", controle.getId());
        resultat.put("dateControle", controle.getDateControle());
        resultat.put("resultat", controle.getResultat().name());
        resultat.put("message", controle.getMessage());

        // Add billet info
        if (billet.getReservation() != null && billet.getReservation().getTrajet() != null) {
            resultat.put("trajetCode", billet.getReservation().getTrajet().getCode());
            resultat.put("gareDepart", billet.getReservation().getTrajet().getGareDepart().getNom());
            resultat.put("gareArrivee", billet.getReservation().getTrajet().getGareArrivee().getNom());
            resultat.put("placeNumero", billet.getReservation().getPlace().getNumero());
            resultat.put("passagerNom", billet.getReservation().getPassager().getNom() + " " + billet.getReservation().getPassager().getPrenom());
        }

        log.info("Contrôle billet QR={} par compagnie {}: {}", qrCode, compagnie.getNomCompagnie(), controle.getResultat());

        return resultat;
    }
}
