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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service fait le contrôle des billets à l'embarquement.
 * La compagnie scanne le QR code du passager (ou tape son code de réservation) ;
 * le service dit si le billet est bon, le marque comme utilisé, et garde une trace du contrôle.
 * QUI L'APPELLE : ControleController (/api/controle), depuis l'écran Angular de scan
 *   de l'espace compagnie.
 * DANS LE PARCOURS : le jour du départ, à la gare, quand le passager monte dans le bus.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ControleService {

    private final BilletRepository billetRepository;
    private final ReservationRepository reservationRepository;
    private final BilletService billetService;
    private final CompagnieRepository compagnieRepository;
    private final ControleBilletRepository controleBilletRepository;

    /**
     * Contrôle un billet scanné.
     * Reçoit : le texte lu (contenu du QR code, ou code de réservation tapé, ex. "RES-482913")
     * et l'id de la compagnie qui contrôle. Renvoie : une Map avec le résultat (valide ou non,
     * message à afficher, nom du passager, trajet, numéro de siège).
     * Étapes :
     *  1. retrouver le billet à partir du code (RG55) ;
     *  2. si la réservation existe mais n'a pas encore de billet, le créer à la volée ;
     *  3. RG50 : refuser si le trajet appartient à une autre compagnie ;
     *  4. préparer l'enregistrement du contrôle ;
     *  5. décider selon le statut du billet (RG51, RG52, RG53) ;
     *  6. enregistrer le contrôle (RG54) ;
     *  7. ajouter les infos d'affichage (passager, trajet, siège).
     * @Transactional : tout est fait en un seul bloc ; si une erreur survient, ni le billet
     * ni le contrôle ne sont enregistrés à moitié.
     */
    @Transactional
    public Map<String, Object> scannerQrCode(String qrCode, Long compagnieId) {
        // Code vide → erreur « Le code QR ou code billet est obligatoire ».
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
                // Si la création échoue (ex. un billet existe déjà), on relit simplement le billet existant.
                try {
                    billet = billetService.genererBillet(reservation.getId());
                } catch (Exception e) {
                    log.warn("Impossible d'auto-générer le billet pour la réservation {}: {}", reservation.getCode(), e.getMessage());
                    billet = billetRepository.findByReservationId(reservation.getId()).orElse(null);
                }
            }
        }

        // Ni billet ni réservation pour ce code → « Billet non trouvé pour le code : ... ».
        if (billet == null) {
            throw new RuntimeException("Billet non trouvé pour le code : " + cleanCode);
        }

        // RG50 : ex. un billet Dakar → Saint-Louis de la compagnie A, scanné par la compagnie B,
        // est refusé avec « Ce billet concerne un trajet de ... : seule cette compagnie peut le valider. »
        // 3. Seule la compagnie qui a enregistré le trajet peut valider le billet (le billet n'est pas modifié sinon)
        if (!estDuTrajetDe(billet.getReservation(), compagnieId)) {
            return refusAutreCompagnie(billet.getReservation());
        }

        // 4. Compagnie effectuant le contrôle
        Compagnie compagnie = compagnieRepository.findById(compagnieId).orElse(null);

        // Le contrôle (date, billet, compagnie) ; son résultat et son message sont remplis juste après.
        ControleBillet controle = new ControleBillet();
        controle.setDateControle(LocalDateTime.now());
        controle.setBillet(billet);
        controle.setCompagnie(compagnie);

        Map<String, Object> resultat = new HashMap<>();

        // Étape 5 : la décision dépend du statut actuel du billet.
        switch (billet.getStatut()) {
            // CONFIRME est un ancien statut équivalent à VALIDE (billets créés avant la migration)
            case VALIDE, CONFIRME -> {
                controle.setResultat(ResultatControle.VALIDE);
                controle.setMessage("Billet valide. Bon voyage !");
                resultat.put("valide", true);
                resultat.put("statut", "VALID");

                // RG51 : le billet passe à UTILISE avec la date et l'heure du scan. Il ne pourra plus resservir.
                billet.setStatut(StatutBillet.UTILISE);
                billet.setDateValidation(LocalDateTime.now());
                billetRepository.save(billet);
            }
            case UTILISE -> {
                // RG52 : déjà scanné → refus avec la date du premier passage,
                // ex. « Ce billet a déjà été utilisé le 14/06/2025 à 07:32 ».
                // Cela empêche deux personnes de voyager avec le même billet (ex. une capture d'écran partagée).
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
                // RG53 : billet d'un trajet terminé (passé à EXPIRE par RG33) → « Ce billet est expiré ».
                controle.setResultat(ResultatControle.INVALIDE);
                controle.setMessage("Ce billet est expiré");
                resultat.put("valide", false);
                resultat.put("expire", true);
                resultat.put("statut", "INVALID");
            }
            case ANNULE -> {
                // RG53 : billet annulé → « Ce billet a été annulé ».
                controle.setResultat(ResultatControle.INVALIDE);
                controle.setMessage("Ce billet a été annulé");
                resultat.put("valide", false);
                resultat.put("annule", true);
                resultat.put("statut", "INVALID");
            }
        }

        // Étape 6 : RG54 - chaque contrôle, accepté ou refusé, est gardé en base (ControleBillet) :
        // c'est l'historique des scans de la compagnie. Il est enregistré si la compagnie a été trouvée.
        if (controle.getCompagnie() != null) {
            controleBilletRepository.save(controle);
            resultat.put("controleId", controle.getId());
        }

        // Le message est celui affiché sur l'écran de scan.
        resultat.put("dateControle", controle.getDateControle());
        resultat.put("resultat", controle.getResultat().name());
        resultat.put("message", controle.getMessage());

        // Étape 7.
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

    // RG50 : vrai si le trajet de cette réservation appartient bien à la compagnie qui scanne.
    private boolean estDuTrajetDe(Reservation reservation, Long compagnieId) {
        return compagnieId != null && reservation != null && reservation.getTrajet() != null
                && reservation.getTrajet().getCompagnie() != null
                && compagnieId.equals(reservation.getTrajet().getCompagnie().getId());
    }

    // RG50 : réponse de refus. Le billet n'est pas modifié, aucun contrôle n'est enregistré,
    // et on ne renvoie ni le nom du passager ni son siège à une compagnie qui n'a pas à les connaître.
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

    /**
     * RG55 : retrouve un billet de plusieurs façons, car on peut scanner le QR code
     * ou taper le code de réservation à la main (ex. "RES-482913").
     * On essaie dans l'ordre : 1) une requête qui cherche par code ou par QR code,
     * 2) par code de réservation, 3) par texte exact du QR code. Renvoie null si rien ne correspond.
     */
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
