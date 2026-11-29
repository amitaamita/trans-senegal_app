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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service gère le suivi GPS des bus en temps réel.
 * L'espace chauffeur envoie régulièrement la position du bus ; le service l'enregistre en base
 * et la diffuse aussitôt par WebSocket à tous les écrans qui suivent le bus.
 * WebSocket = une connexion qui reste ouverte entre le serveur et le navigateur : le serveur
 * peut « pousser » une nouvelle position sans que la page ait besoin de la redemander.
 * QUI L'APPELLE : PositionController (/api/position) pour l'envoi par le chauffeur et la lecture
 *   des positions ; ChauffeurEspaceController quand le chauffeur termine son trajet (signal d'arrêt).
 * DANS LE PARCOURS : pendant le voyage : écran du chauffeur (envoi) et cartes de suivi (réception).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PositionService {

    private final PositionBusRepository positionBusRepository;
    private final TrajetRepository trajetRepository;
    private final SimpMessagingTemplate messagingTemplate;

    /**
     * Enregistre une nouvelle position du bus et la diffuse en direct.
     * Reçoit : la position (id du trajet, latitude, longitude) et l'id du chauffeur connecté.
     * Renvoie : la position enregistrée.
     * Étapes :
     *  1. retrouver le trajet ;
     *  2. RG56 : vérifier que c'est bien le chauffeur affecté à ce trajet ;
     *  3. RG57 : vérifier que le trajet est EN_COURS ;
     *  4. enregistrer la position avec l'heure actuelle (RG58) ;
     *  5. la diffuser par WebSocket (RG58).
     */
    @Transactional
    public PositionBus envoyerPosition(PositionDTO dto, Long chauffeurId) {
        Trajet trajet = trajetRepository.findById(dto.getTrajetId())
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + dto.getTrajetId()));
        // Étape 2 : RG56 → « Ce trajet ne vous est pas attribué ».
        // Un chauffeur ne peut pas faire bouger sur la carte le bus d'un collègue.
        // Un chauffeur n'envoie la position que pour un trajet qui lui est attribué
        if (trajet.getChauffeur() == null || !trajet.getChauffeur().getId().equals(chauffeurId)) {
            throw new RuntimeException("Ce trajet ne vous est pas attribué");
        }
        // Étape 3 : RG57 - trajet pas encore parti ou déjà terminé → « Le suivi GPS est arrêté pour ce trajet ».
        if (trajet.getStatut() != StatutTrajet.EN_COURS) {
            throw new RuntimeException("Le suivi GPS est arrêté pour ce trajet");
        }

        // Étape 4 : RG58 - chaque position est gardée en base (historique du trajet).
        PositionBus position = new PositionBus();
        position.setLatitude(dto.getLatitude());
        position.setLongitude(dto.getLongitude());
        position.setTimestamp(LocalDateTime.now());
        position.setEstSimule(true);
        position.setTrajet(trajet);

        position = positionBusRepository.save(position);

        // Étape 5 : RG58 - on prépare un message avec la position et les infos utiles à la carte
        // (villes, compagnie, chauffeur, immatriculation du bus).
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

        // Deux « canaux » de diffusion : "/topic/positions/15" pour ceux qui suivent seulement
        // le trajet n°15, et "/topic/positions" pour ceux qui suivent tous les bus à la fois.
        messagingTemplate.convertAndSend("/topic/positions/" + dto.getTrajetId(), positionData);
        messagingTemplate.convertAndSend("/topic/positions", positionData);

        log.debug("Position envoyée pour trajet {}: ({}, {})",
                trajet.getCode(), dto.getLatitude(), dto.getLongitude());

        return position;
    }

    /**
     * RG59 : prévient en direct que le trajet est terminé.
     * Envoie un message de type "STOPPED" sur les deux canaux WebSocket ; la carte Angular sait
     * alors que ce bus n'est plus en route.
     * Appelée par ChauffeurEspaceController quand le chauffeur passe son trajet à TERMINE.
     */
    public void signalerArret(Long trajetId) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("type", "STOPPED");
        event.put("trajetId", trajetId);
        event.put("timestamp", LocalDateTime.now());
        messagingTemplate.convertAndSend("/topic/positions/" + trajetId, event);
        messagingTemplate.convertAndSend("/topic/positions", event);
    }

    // Les 10 dernières positions d'un trajet, de la plus récente à la plus ancienne.
    @Transactional(readOnly = true)
    public List<PositionBus> getPositionsByTrajet(Long trajetId) {
        return positionBusRepository.findTop10ByTrajetIdOrderByTimestampDesc(trajetId);
    }

    /**
     * Renvoie la dernière position connue de chaque bus EN_COURS, pour la carte générale.
     * Pour chaque trajet en cours :
     *  1. on prend sa position la plus récente ;
     *  2. RG60 : le bus est « en mouvement » si cette position date de moins de 10 minutes,
     *     sinon il est affiché comme arrêté (ex. le chauffeur n'envoie plus rien) ;
     *  3. si aucune position n'a encore été envoyée, on place le bus sur sa gare de départ
     *     (en mouvement = false). Sans coordonnées de gare non plus, le trajet n'est pas affiché.
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getPositionsActives() {
        List<Trajet> trajets = trajetRepository.findByStatut(StatutTrajet.EN_COURS);
        List<Map<String, Object>> result = new java.util.ArrayList<>();
        // RG60 : seuil = maintenant moins 10 minutes.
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