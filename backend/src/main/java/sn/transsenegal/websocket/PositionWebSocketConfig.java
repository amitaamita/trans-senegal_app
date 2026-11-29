package sn.transsenegal.websocket;

import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Met en place le temps réel pour le suivi GPS des bus.
 * HTTP classique = le navigateur demande, le serveur répond. WebSocket = une connexion
 * qui reste ouverte : le serveur peut "pousser" la nouvelle position du bus au passager
 * sans que celui-ci recharge la page.
 * On utilise STOMP par-dessus WebSocket : un petit protocole de messagerie avec des
 * "sujets" (topics) auxquels on s'abonne, comme une chaîne de radio.
 * Exemple : le passager du trajet 3 s'abonne à /topic/positions/3 ; quand le chauffeur
 * envoie sa position (API REST POST /api/position), PositionService la diffuse sur ce sujet.
 * QUI L'UTILISE : le front Angular (page de suivi) et PositionService (qui publie).
 */
@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class PositionWebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final PositionWebSocketHandler positionWebSocketHandler;

    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    // "/topic" : préfixe des sujets gérés par un petit diffuseur en mémoire (simple broker).
    // "/app" : préfixe prévu pour les messages envoyés par le client vers le serveur
    // (en pratique refusés ici : voir PositionWebSocketHandler, commande SEND).
    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic");
        config.setApplicationDestinationPrefixes("/app");
    }

    // Adresse de connexion : /ws. Seuls les sites autorisés (même liste que le CORS)
    // peuvent s'y connecter. withSockJS() : solution de secours si le navigateur
    // ne supporte pas WebSocket directement.
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
            .setAllowedOriginPatterns(allowedOrigins.split(","))
                .withSockJS();
    }

    // Chaque message qui ARRIVE d'un client passe d'abord par PositionWebSocketHandler,
    // qui joue le rôle de vigile (vérifie le jeton, les abonnements, bloque les envois).
    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(positionWebSocketHandler);
    }
}
