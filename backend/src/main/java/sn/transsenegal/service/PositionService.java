package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.PositionDTO;
import sn.transsenegal.entity.PositionBus;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.PositionBusRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class PositionService {

    private final PositionBusRepository positionBusRepository;
    private final TrajetRepository trajetRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public PositionBus envoyerPosition(PositionDTO dto, Long chauffeurId) {
        Trajet trajet = trajetRepository.findById(dto.getTrajetId())
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + dto.getTrajetId()));
        // Un chauffeur n'envoie la position que pour un trajet qui lui est attribué
        if (trajet.getChauffeur() == null || !trajet.getChauffeur().getId().equals(chauffeurId)) {
            throw new RuntimeException("Ce trajet ne vous est pas attribué");
        }
        if (trajet.getStatut() != StatutTrajet.EN_COURS) {
            throw new RuntimeException("Le suivi GPS est arrêté pour ce trajet");
        }

        PositionBus position = new PositionBus();
        position.setLatitude(dto.getLatitude());
        position.setLongitude(dto.getLongitude());
        position.setTimestamp(LocalDateTime.now());
        position.setEstSimule(true);
        position.setTrajet(trajet);

        position = positionBusRepository.save(position);

        // Send via WebSocket
        Map<String, Object> positionData = new LinkedHashMap<>();
        positionData.put("trajetId", trajet.getId());
        positionData.put("trajetCode", trajet.getCode());
        positionData.put("latitude", position.getLatitude());
        positionData.put("longitude", position.getLongitude());
        positionData.put("timestamp", position.getTimestamp());
        positionData.put("villeDepart", trajet.getGareDepart() != null ? trajet.getGareDepart().getVille() : "");
        positionData.put("villeArrivee", trajet.getGareArrivee() != null ? trajet.getGareArrivee().getVille() : "");
        positionData.put("compagnie", trajet.getCompagnie() != null ? trajet.getCompagnie().getNomCompagnie() : "");
        positionData.put("chauffeur", trajet.getChauffeur() != null ? trajet.getChauffeur().getPrenom() + " " + trajet.getChauffeur().getNom() : "");
        positionData.put("vehicule", trajet.getVehicule() != null ? trajet.getVehicule().getImmatriculation() : "");
        positionData.put("enMouvement", true);

        messagingTemplate.convertAndSend("/topic/positions/" + dto.getTrajetId(), positionData);
        messagingTemplate.convertAndSend("/topic/positions", positionData);

        log.debug("Position envoyée pour trajet {}: ({}, {})",
                trajet.getCode(), dto.getLatitude(), dto.getLongitude());

        return position;
    }

    public void signalerArret(Long trajetId) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("type", "STOPPED");
        event.put("trajetId", trajetId);
        event.put("timestamp", LocalDateTime.now());
        messagingTemplate.convertAndSend("/topic/positions/" + trajetId, event);
        messagingTemplate.convertAndSend("/topic/positions", event);
    }

    @Transactional(readOnly = true)
    public List<PositionBus> getPositionsByTrajet(Long trajetId) {
        return positionBusRepository.findTop10ByTrajetIdOrderByTimestampDesc(trajetId);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getPositionsActives() {
        List<Trajet> trajets = trajetRepository.findByStatut(StatutTrajet.EN_COURS);
        List<Map<String, Object>> result = new java.util.ArrayList<>();
        LocalDateTime seuilActif = LocalDateTime.now().minusMinutes(10);

        for (Trajet t : trajets) {
            List<PositionBus> positions = positionBusRepository.findTop10ByTrajetIdOrderByTimestampDesc(t.getId());
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("trajetId", t.getId());
            map.put("trajetCode", t.getCode());
            map.put("villeDepart", t.getGareDepart() != null ? t.getGareDepart().getVille() : "");
            map.put("villeArrivee", t.getGareArrivee() != null ? t.getGareArrivee().getVille() : "");
            map.put("compagnie", t.getCompagnie() != null ? t.getCompagnie().getNomCompagnie() : "");
            map.put("chauffeur", t.getChauffeur() != null ? t.getChauffeur().getPrenom() + " " + t.getChauffeur().getNom() : "");
            map.put("vehicule", t.getVehicule() != null ? t.getVehicule().getImmatriculation() : "");

            if (!positions.isEmpty()) {
                PositionBus pos = positions.get(0);
                map.put("latitude", pos.getLatitude());
                map.put("longitude", pos.getLongitude());
                map.put("timestamp", pos.getTimestamp());
                boolean enMouvement = pos.getTimestamp() != null && pos.getTimestamp().isAfter(seuilActif);
                map.put("enMouvement", enMouvement);
                result.add(map);
            } else if (t.getGareDepart() != null && t.getGareDepart().getLatitude() != null) {
                map.put("latitude", t.getGareDepart().getLatitude());
                map.put("longitude", t.getGareDepart().getLongitude());
                map.put("timestamp", t.getDateDepart());
                map.put("enMouvement", false);
                result.add(map);
            }
        }
        return result;
    }
}