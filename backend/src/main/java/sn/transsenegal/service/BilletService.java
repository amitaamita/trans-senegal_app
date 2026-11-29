package sn.transsenegal.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.enums.StatutBillet;
import sn.transsenegal.repository.BilletRepository;
import sn.transsenegal.repository.ReservationRepository;

import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service fabrique et affiche les billets électroniques.
 * Un billet est créé quand une réservation est payée ; il contient un QR code unique
 * que la compagnie scanne à l'embarquement.
 * QUI L'APPELLE : PaiementService (création du billet après un paiement réussi),
 *   ControleService (création de secours au moment du scan) et BilletController
 *   (/api/billets) pour l'écran Angular où le passager affiche son billet.
 * DANS LE PARCOURS : juste après le paiement (création), quand le passager ouvre son billet,
 *   puis le jour du départ au moment du contrôle.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BilletService {

    private final BilletRepository billetRepository;
    private final ReservationRepository reservationRepository;

    /**
     * Crée le billet d'une réservation.
     * Reçoit : l'id de la réservation. Renvoie : le billet enregistré.
     * Étapes :
     *  1. retrouver la réservation ;
     *  2. RG48 : refuser s'il existe déjà un billet (un seul billet par réservation) ;
     *  3. construire le texte du QR code, unique car il contient l'id et le code de la réservation ;
     *  4. créer le billet au statut VALIDE avec sa date d'émission, et l'enregistrer.
     */
    @Transactional
    public Billet genererBillet(Long reservationId) {
        // Étape 1 : réservation inconnue → « Réservation non trouvée avec l'ID: ... ».
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + reservationId));

        // Étape 2 : RG48 → « Un billet existe déjà pour cette réservation ».
        if (billetRepository.findByReservationId(reservationId).isPresent()) {
            throw new RuntimeException("Un billet existe déjà pour cette réservation");
        }

        // Étape 3 : ex. réservation n°15, code RES-482913 → "TRANSSENEGAL-BILLET-15-RES-482913".
        // C'est ce TEXTE qui est stocké en base. L'image du QR code est recalculée à chaque affichage
        // (la ligne suivante calcule une image, mais elle n'est pas utilisée dans cette méthode).
        String qrContent = "TRANSSENEGAL-BILLET-" + reservationId + "-" + reservation.getCode();
        String qrCodeBase64 = generateQrCodeBase64(qrContent);

        // Étape 4 : statut VALIDE = billet prêt à être scanné à l'embarquement.
        Billet billet = new Billet();
        billet.setQrCode(qrContent);
        billet.setStatut(StatutBillet.VALIDE);
        billet.setDateEmission(LocalDateTime.now());
        billet.setReservation(reservation);

        billet = billetRepository.save(billet);

        log.info("Billet généré pour la réservation {}: QR={}", reservation.getCode(), billet.getQrCode());

        return billet;
    }

    /**
     * Transforme un texte en image de QR code (PNG de 300 x 300 pixels) avec la bibliothèque ZXing,
     * puis encode l'image en Base64 (une image écrite sous forme de texte) pour pouvoir l'envoyer
     * dans le JSON et l'afficher directement dans une balise image côté Angular.
     * En cas de problème, on renvoie le texte brut au lieu de l'image.
     */
    private String generateQrCodeBase64(String content) {
        try {
            Map<EncodeHintType, Object> hints = new HashMap<>();
            hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
            hints.put(EncodeHintType.MARGIN, 1);

            QRCodeWriter qrCodeWriter = new QRCodeWriter();
            BitMatrix bitMatrix = qrCodeWriter.encode(content, BarcodeFormat.QR_CODE, 300, 300, hints);

            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", outputStream);

            return Base64.getEncoder().encodeToString(outputStream.toByteArray());
        } catch (Exception e) {
            log.error("Erreur lors de la génération du QR code: {}", e.getMessage());
            return content;
        }
    }

    /**
     * Retrouve un billet à partir du texte exact de son QR code.
     * Exception : « Billet non trouvé avec ce QR code » si aucun billet ne correspond.
     */
    @Transactional(readOnly = true)
    public Billet getBilletByQrCode(String qrCode) {
        return billetRepository.findByQrCode(qrCode)
                .orElseThrow(() -> new RuntimeException("Billet non trouvé avec ce QR code"));
    }

    /**
     * Prépare toutes les informations du billet pour l'écran du passager.
     * Reçoit : l'id du billet. Renvoie : une Map avec les infos du billet et des sous-parties
     * "reservation", "passager", "trajet", "compagnie", "vehicule", "place".
     * Étapes :
     *  1. charger le billet puis sa réservation avec ses détails ;
     *  2. infos du billet (image du QR code, statut, dates) et montant payé (RG42) ;
     *  3. infos de la réservation, du passager, de la compagnie et du véhicule ;
     *  4. infos du trajet (gares, date, heure, prix) et de la place (numéro, rangée, fenêtre) ;
     *  5. tout regrouper dans une seule Map renvoyée à Angular.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> afficherBillet(Long billetId) {
        // Étape 1 : billet puis réservation, sinon message « ... non trouvé(e) ... ».
        Billet billet = billetRepository.findById(billetId)
                .orElseThrow(() -> new RuntimeException("Billet non trouvé avec l'ID: " + billetId));

        Reservation reservation = reservationRepository.findReservationWithDetails(billet.getReservation().getId())
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée pour le billet: " + billetId));

        // Étape 2 : l'image du QR code est générée ici, au moment de l'affichage, à partir du texte stocké.
        Map<String, Object> billetData = new HashMap<>();
        billetData.put("id", billet.getId());
        billetData.put("qrCode", generateQrCodeBase64(billet.getQrCode()));
        billetData.put("statut", billet.getStatut().name());
        billetData.put("dateEmission", billet.getDateEmission());
        billetData.put("dateValidation", billet.getDateValidation());

        // RG42 : on affiche le montant enregistré au moment de la réservation, même si la compagnie
        // a changé le prix depuis. Le prix actuel du trajet ne sert que si ce montant manque.
        java.math.BigDecimal montant = reservation.getMontantTotal() != null
            ? reservation.getMontantTotal()
            : reservation.getTrajet().getPrix();
        billetData.put("montant", montant);

        // Étape 3 : réservation, passager, compagnie. Une info absente est remplacée par "" pour
        // ne pas faire planter l'affichage.
        Map<String, Object> reservationData = new HashMap<>();
        reservationData.put("code", reservation.getCode());
        reservationData.put("montantTotal", montant);
        reservationData.put("dateReservation", reservation.getDateReservation());

        Map<String, Object> passagerData = new HashMap<>();
        passagerData.put("nom", reservation.getPassager().getNom());
        passagerData.put("prenom", reservation.getPassager().getPrenom());
        passagerData.put("email", reservation.getPassager().getEmail());

        Compagnie compagnie = (reservation.getTrajet() != null) ? reservation.getTrajet().getCompagnie() : null;
        String nomCompagnie = "";
        String telephoneCompagnie = "";
        String numeroAgrement = "";
        if (compagnie != null) {
            nomCompagnie = compagnie.getNomCompagnie() != null ? compagnie.getNomCompagnie() : (compagnie.getNom() != null ? compagnie.getNom() : "");
            telephoneCompagnie = compagnie.getTelephone() != null ? compagnie.getTelephone() : "";
            numeroAgrement = compagnie.getNumeroAgrement() != null ? compagnie.getNumeroAgrement() : "";
        }

        // Véhicule : celui du trajet en priorité, sinon celui de la place réservée.
        Vehicule vehicule = null;
        if (reservation.getTrajet() != null && reservation.getTrajet().getVehicule() != null) {
            vehicule = reservation.getTrajet().getVehicule();
        } else if (reservation.getPlace() != null && reservation.getPlace().getVehicule() != null) {
            vehicule = reservation.getPlace().getVehicule();
        }

        String matriculeVehicule = (vehicule != null && vehicule.getImmatriculation() != null) ? vehicule.getImmatriculation() : "";
        String typeVehicule = (vehicule != null && vehicule.getType() != null) ? vehicule.getType().name() : "";
        Integer nbPlacesVehicule = (vehicule != null) ? vehicule.getNbPlaces() : null;

        // Étape 4 : le trajet. Plusieurs clés portent la même valeur (matricule, immatriculation...)
        // pour que le front trouve l'information quel que soit le nom de clé qu'il utilise.
        Map<String, Object> trajetData = new HashMap<>();
        trajetData.put("id", reservation.getTrajet().getId());
        trajetData.put("code", reservation.getTrajet().getCode());
        trajetData.put("gareDepart", reservation.getTrajet().getGareDepart().getNom());
        trajetData.put("gareArrivee", reservation.getTrajet().getGareArrivee().getNom());
        trajetData.put("dateDepart", reservation.getTrajet().getDateDepart());
        trajetData.put("heureDepart", reservation.getTrajet().getHeureDepart());
        trajetData.put("prix", reservation.getTrajet().getPrix());
        trajetData.put("compagnie", nomCompagnie);
        trajetData.put("compagnieTelephone", telephoneCompagnie);
        trajetData.put("telephoneCompagnie", telephoneCompagnie);
        trajetData.put("telephone", telephoneCompagnie);
        trajetData.put("numeroAgrement", numeroAgrement);
        trajetData.put("matricule", matriculeVehicule);
        trajetData.put("immatriculation", matriculeVehicule);
        trajetData.put("matriculeVehicule", matriculeVehicule);
        trajetData.put("immatriculationVehicule", matriculeVehicule);
        trajetData.put("typeVehicule", typeVehicule);
        trajetData.put("nbPlaces", nbPlacesVehicule);
        trajetData.put("nbPlacesVehicule", nbPlacesVehicule);

        Map<String, Object> compagnieData = new HashMap<>();
        if (compagnie != null) {
            compagnieData.put("id", compagnie.getId());
            compagnieData.put("nom", nomCompagnie);
            compagnieData.put("nomCompagnie", nomCompagnie);
            compagnieData.put("telephone", telephoneCompagnie);
            compagnieData.put("numeroAgrement", numeroAgrement);
            compagnieData.put("email", compagnie.getEmail() != null ? compagnie.getEmail() : "");
        }

        Map<String, Object> vehiculeData = new HashMap<>();
        if (vehicule != null) {
            vehiculeData.put("id", vehicule.getId());
            vehiculeData.put("matricule", matriculeVehicule);
            vehiculeData.put("immatriculation", matriculeVehicule);
            vehiculeData.put("type", typeVehicule);
            vehiculeData.put("nbPlaces", nbPlacesVehicule);
            vehiculeData.put("marque", vehicule.getMarque());
            vehiculeData.put("modele", vehicule.getModele());
        }

        // La place, ex. siège 12 : rangée 3, colonne 4, côté fenêtre (voir RG16 dans TrajetService).
        Map<String, Object> placeData = new HashMap<>();
        placeData.put("numero", reservation.getPlace().getNumero());
        placeData.put("rangee", reservation.getPlace().getRangee());
        placeData.put("colonne", reservation.getPlace().getColonne());
        placeData.put("estCoteFenetre", reservation.getPlace().getEstCoteFenetre());

        // Étape 5 : tout est regroupé dans une seule réponse.
        billetData.put("reservation", reservationData);
        billetData.put("passager", passagerData);
        billetData.put("trajet", trajetData);
        billetData.put("compagnie", compagnieData);
        billetData.put("vehicule", vehiculeData);
        billetData.put("place", placeData);

        return billetData;
    }
}