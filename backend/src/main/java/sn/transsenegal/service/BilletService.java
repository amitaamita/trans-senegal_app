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

@Slf4j
@Service
@RequiredArgsConstructor
public class BilletService {

    private final BilletRepository billetRepository;
    private final ReservationRepository reservationRepository;

    @Transactional
    public Billet genererBillet(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + reservationId));

        if (billetRepository.findByReservationId(reservationId).isPresent()) {
            throw new RuntimeException("Un billet existe déjà pour cette réservation");
        }

        String qrContent = "TRANSSENEGAL-BILLET-" + reservationId + "-" + reservation.getCode();
        String qrCodeBase64 = generateQrCodeBase64(qrContent);

        Billet billet = new Billet();
        billet.setQrCode(qrContent);
        billet.setStatut(StatutBillet.VALIDE);
        billet.setDateEmission(LocalDateTime.now());
        billet.setReservation(reservation);

        billet = billetRepository.save(billet);

        log.info("Billet généré pour la réservation {}: QR={}", reservation.getCode(), billet.getQrCode());

        return billet;
    }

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

    @Transactional(readOnly = true)
    public Billet getBilletByQrCode(String qrCode) {
        return billetRepository.findByQrCode(qrCode)
                .orElseThrow(() -> new RuntimeException("Billet non trouvé avec ce QR code"));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> afficherBillet(Long billetId) {
        Billet billet = billetRepository.findById(billetId)
                .orElseThrow(() -> new RuntimeException("Billet non trouvé avec l'ID: " + billetId));

        Reservation reservation = reservationRepository.findReservationWithDetails(billet.getReservation().getId())
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée pour le billet: " + billetId));

        Map<String, Object> billetData = new HashMap<>();
        billetData.put("id", billet.getId());
        billetData.put("qrCode", generateQrCodeBase64(billet.getQrCode()));
        billetData.put("statut", billet.getStatut().name());
        billetData.put("dateEmission", billet.getDateEmission());
        billetData.put("dateValidation", billet.getDateValidation());

        java.math.BigDecimal montant = reservation.getMontantTotal() != null
            ? reservation.getMontantTotal()
            : reservation.getTrajet().getPrix();
        billetData.put("montant", montant);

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

        Vehicule vehicule = null;
        if (reservation.getTrajet() != null && reservation.getTrajet().getVehicule() != null) {
            vehicule = reservation.getTrajet().getVehicule();
        } else if (reservation.getPlace() != null && reservation.getPlace().getVehicule() != null) {
            vehicule = reservation.getPlace().getVehicule();
        }

        String matriculeVehicule = (vehicule != null && vehicule.getImmatriculation() != null) ? vehicule.getImmatriculation() : "";
        String typeVehicule = (vehicule != null && vehicule.getType() != null) ? vehicule.getType().name() : "";
        Integer nbPlacesVehicule = (vehicule != null) ? vehicule.getNbPlaces() : null;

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

        Map<String, Object> placeData = new HashMap<>();
        placeData.put("numero", reservation.getPlace().getNumero());
        placeData.put("rangee", reservation.getPlace().getRangee());
        placeData.put("colonne", reservation.getPlace().getColonne());
        placeData.put("estCoteFenetre", reservation.getPlace().getEstCoteFenetre());

        billetData.put("reservation", reservationData);
        billetData.put("passager", passagerData);
        billetData.put("trajet", trajetData);
        billetData.put("compagnie", compagnieData);
        billetData.put("vehicule", vehiculeData);
        billetData.put("place", placeData);

        return billetData;
    }
}