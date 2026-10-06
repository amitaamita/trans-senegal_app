package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.PositionDTO;
import sn.transsenegal.entity.PositionBus;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.repository.PositionBusRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
import java.util.HashMap;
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
    public PositionBus envoyerPosition(PositionDTO dto) {
        Trajet trajet = trajetRepository.findById(dto.getTrajetId())
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + dto.getTrajetId()));

        PositionBus position = new PositionBus();
        position.setLatitude(dto.getLatitude());
        position.setLongitude(dto.getLongitude());
        position.setTimestamp(LocalDateTime.now());
        position.setEstSimule(true);
        position.setTrajet(trajet);

        position = positionBusRepository.save(position);

        // Send via WebSocket
        Map<String, Object> positionData = new HashMap<>();
        positionData.put("trajetId", trajet.getId());
        positionData.put("trajetCode", trajet.getCode());
        positionData.put("latitude", position.getLatitude());
        positionData.put("longitude", position.getLongitude());
        positionData.put("timestamp", position.getTimestamp());

        messagingTemplate.convertAndSend("/topic/positions/" + dto.getTrajetId(), positionData);

        log.debug("Position envoyée pour trajet {}: ({}, {})",
                trajet.getCode(), dto.getLatitude(), dto.getLongitude());

        return position;
    }

    @Transactional(readOnly = true)
    public List<PositionBus> getPositionsByTrajet(Long trajetId) {
        return positionBusRepository.findTop10ByTrajetIdOrderByTimestampDesc(trajetId);
    }
}