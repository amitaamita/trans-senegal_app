package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.ControleBillet;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.enums.ResultatControle;
import sn.transsenegal.enums.StatutBillet;
import sn.transsenegal.repository.BilletRepository;
import sn.transsenegal.repository.CompagnieRepository;
import sn.transsenegal.repository.ControleBilletRepository;
import sn.transsenegal.repository.ReservationRepository;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class ControleService {

    private final BilletRepository billetRepository;
    private final ReservationRepository reservationRepository;
    private final BilletService billetService;
    private final CompagnieRepository compagnieRepository;
    private final ControleBilletRepository controleBilletRepository;

    @Transactional
    public Map<String, Object> scannerQrCode(String qrCode, Long compagnieId) {
        if (qrCode == null || qrCode.trim().isEmpty()) {
            throw new IllegalArgumentException("Le code QR ou code billet est obligatoire");
        }
        String cleanCode = qrCode.trim();

        // 1. Recherche du billet par plusieurs stratégies (code complet, code réservation, substring)
        Billet billet = findBillet(cleanCode);

        // 2. Si aucun billet n'existe mais qu'une réservation existe, on génère le billet à la volée
        if (billet == null) {
            Optional<Reservation> resOpt = reservationRepository.findByCodeWithDetails(cleanCode);
            if (resOpt.isEmpty()) {
                resOpt = reservationRepository.findByCode(cleanCode);
            }
            if (resOpt.isPresent()) {
                Reservation reservation = resOpt.get();
                // Pas de billet généré pour un trajet d'une autre compagnie
                if (!estDuTrajetDe(reservation, compagnieId)) return refusAutreCompagnie(reservation);
                try {
                    billet = billetService.genererBillet(reservation.getId());
                } catch (Exception e) {
                    log.warn("Impossible d'auto-générer le billet pour la réservation {}: {}", reservation.getCode(), e.getMessage());
                    billet = billetRepository.findByReservationId(reservation.getId()).orElse(null);
                }
            }
        }

        if (billet == null) {
            throw new RuntimeException("Billet non trouvé pour le code : " + cleanCode);
        }

        // 3. Seule la compagnie qui a enregistré le trajet peut valider le billet (le billet n'est pas modifié sinon)
        if (!estDuTrajetDe(billet.getReservation(), compagnieId)) {
            return refusAutreCompagnie(billet.getReservation());
        }

        // 4. Compagnie effectuant le contrôle
        Compagnie compagnie = compagnieRepository.findById(compagnieId).orElse(null);

        ControleBillet controle = new ControleBillet();
        controle.setDateControle(LocalDateTime.now());
        controle.setBillet(billet);
        controle.setCompagnie(compagnie);

        Map<String, Object> resultat = new HashMap<>();

        switch (billet.getStatut()) {
            // CONFIRME est un ancien statut équivalent à VALIDE (billets créés avant la migration)
            case VALIDE, CONFIRME -> {
                controle.setResultat(ResultatControle.VALIDE);
                controle.setMessage("Billet valide. Bon voyage !");
                resultat.put("valide", true);
                resultat.put("statut", "VALID");

                billet.setStatut(StatutBillet.UTILISE);
                billet.setDateValidation(LocalDateTime.now());
                billetRepository.save(billet);
            }
            case UTILISE -> {
                controle.setResultat(ResultatControle.DEJA_UTILISE);
                controle.setMessage(billet.getDateValidation() != null
                        ? "Ce billet a déjà été utilisé le " + billet.getDateValidation()
                                .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy 'à' HH:mm"))
                        : "Ce billet a déjà été utilisé");
                resultat.put("valide", false);
                resultat.put("dejaUtilise", true);
                resultat.put("statut", "DEJA_UTILISE");
            }
            case EXPIRE -> {
                controle.setResultat(ResultatControle.INVALIDE);
                controle.setMessage("Ce billet est expiré");
                resultat.put("valide", false);
                resultat.put("expire", true);
                resultat.put("statut", "INVALID");
            }
            case ANNULE -> {
                controle.setResultat(ResultatControle.INVALIDE);
                controle.setMessage("Ce billet a été annulé");
                resultat.put("valide", false);
                resultat.put("annule", true);
                resultat.put("statut", "INVALID");
            }
        }

        if (controle.getCompagnie() != null) {
            controleBilletRepository.save(controle);
            resultat.put("controleId", controle.getId());
        }

        resultat.put("dateControle", controle.getDateControle());
        resultat.put("resultat", controle.getResultat().name());
        resultat.put("message", controle.getMessage());

        // Données complètes pour l'affichage frontend
        if (billet.getReservation() != null) {
            Reservation r = billet.getReservation();
            Map<String, Object> resObj = new HashMap<>();
            resObj.put("code", r.getCode());

            String passagerNom = "";
            if (r.getPassager() != null) {
                passagerNom = ((r.getPassager().getPrenom() != null ? r.getPassager().getPrenom() : "") + " " +
                               (r.getPassager().getNom() != null ? r.getPassager().getNom() : "")).trim();
            }
            resObj.put("passager", passagerNom);

            String trajetNom = "";
            if (r.getTrajet() != null) {
                String dep = (r.getTrajet().getGareDepart() != null) ? r.getTrajet().getGareDepart().getNom() : "";
                String arr = (r.getTrajet().getGareArrivee() != null) ? r.getTrajet().getGareArrivee().getNom() : "";
                trajetNom = dep + " → " + arr;
                resultat.put("trajetCode", r.getTrajet().getCode());
                resultat.put("gareDepart", dep);
                resultat.put("gareArrivee", arr);
            }
            resObj.put("trajet", trajetNom);
            resultat.put("reservation", resObj);

            if (r.getPlace() != null) {
                resultat.put("placeNumero", r.getPlace().getNumero());
            }
            resultat.put("passagerNom", passagerNom);
        }

        log.info("Contrôle billet code={} (QR={}): {}", cleanCode, billet.getQrCode(), controle.getResultat());

        return resultat;
    }

    private boolean estDuTrajetDe(Reservation reservation, Long compagnieId) {
        return compagnieId != null && reservation != null && reservation.getTrajet() != null
                && reservation.getTrajet().getCompagnie() != null
                && compagnieId.equals(reservation.getTrajet().getCompagnie().getId());
    }

    // Billet d'un trajet d'une autre compagnie : refus, sans les informations du passager
    private Map<String, Object> refusAutreCompagnie(Reservation reservation) {
        String nomCompagnie = reservation != null && reservation.getTrajet() != null && reservation.getTrajet().getCompagnie() != null
                ? reservation.getTrajet().getCompagnie().getNomCompagnie() : "une autre compagnie";
        log.info("Contrôle refusé : billet de la réservation {} (trajet de {})", reservation != null ? reservation.getCode() : "?", nomCompagnie);
        Map<String, Object> resultat = new HashMap<>();
        resultat.put("valide", false);
        resultat.put("autreCompagnie", true);
        resultat.put("statut", "AUTRE_COMPAGNIE");
        resultat.put("resultat", ResultatControle.INVALIDE.name());
        resultat.put("dateControle", LocalDateTime.now());
        resultat.put("message", "Ce billet concerne un trajet de " + nomCompagnie + " : seule cette compagnie peut le valider.");
        return resultat;
    }

    private Billet findBillet(String code) {
        // Recherche prioritaire par requête HQL optimisée
        List<Billet> billets = billetRepository.findByCodeOrQrCode(code);
        if (!billets.isEmpty()) {
            return billets.get(0);
        }

        Optional<Billet> byResCode = billetRepository.findByReservationCode(code);
        if (byResCode.isPresent()) {
            return byResCode.get();
        }

        Optional<Billet> byQr = billetRepository.findByQrCode(code);
        if (byQr.isPresent()) {
            return byQr.get();
        }

        return null;
    }
}
