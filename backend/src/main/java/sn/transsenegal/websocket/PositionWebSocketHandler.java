package sn.transsenegal.websocket;

import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageHeaders;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.stereotype.Component;
import sn.transsenegal.security.JwtUtils;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le "vigile" du canal temps réel : il intercepte chaque message STOMP envoyé
 * par un navigateur, AVANT qu'il soit traité (méthode preSend).
 *  - CONNECT (ouverture) : un jeton JWT valide est obligatoire ;
 *  - SUBSCRIBE (abonnement) : autorisé seulement sur /topic/positions/{numéro de trajet} ;
 *  - SEND (publication) : toujours refusé. Un client ne peut donc pas envoyer une
 *    fausse position de bus ; les positions passent uniquement par l'API REST,
 *    réservée au rôle CHAUFFEUR.
 * QUI L'UTILISE : PositionWebSocketConfig l'enregistre sur le canal entrant.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PositionWebSocketHandler implements ChannelInterceptor {

    private final JwtUtils jwtUtils;
    private final UserDetailsService userDetailsService;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        // On regarde le type de message STOMP. Lever AccessDeniedException = refuser le message.
        switch (accessor.getCommand()) {
            case CONNECT -> authenticate(accessor);
            case SUBSCRIBE -> authorizeSubscription(accessor);
            case SEND -> throw new AccessDeniedException("Les positions doivent être envoyées via l'API REST.");
            default -> { }
        }

        if (accessor.getDestination() != null) {
            log.debug("WebSocket message to: {}", accessor.getDestination());
        }
        return message;
    }

    // À l'ouverture : même principe que JwtAuthenticationFilter pour le HTTP.
    // Le client met "Authorization: Bearer <jeton>" dans les en-têtes STOMP ;
    // on vérifie le jeton puis on attache l'utilisateur à la session WebSocket (setUser).
    private void authenticate(StompHeaderAccessor accessor) {
        String authorization = accessor.getFirstNativeHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new AccessDeniedException("Un jeton JWT est requis pour établir une session STOMP.");
        }

        try {
            String token = authorization.substring(7);
            String username = jwtUtils.extractUsername(token);
            UserDetails user = userDetailsService.loadUserByUsername(username);
            if (!jwtUtils.validateToken(token, user)) {
                throw new AccessDeniedException("Le jeton JWT STOMP est invalide ou expiré.");
            }
            Authentication authentication = UsernamePasswordAuthenticationToken.authenticated(
                    user, null, user.getAuthorities());
            accessor.setUser(authentication);
        } catch (AccessDeniedException exception) {
            throw exception;
        } catch (RuntimeException exception) {
            throw new AccessDeniedException("Le jeton JWT STOMP est invalide ou expiré.");
        }
    }

    // À l'abonnement : il faut être authentifié, et la destination doit avoir exactement
    // la forme /topic/positions/ suivi d'un nombre (\d+ = un ou plusieurs chiffres),
    // ex. /topic/positions/3. Tout autre sujet est refusé.
    private void authorizeSubscription(StompHeaderAccessor accessor) {
        if (!(accessor.getUser() instanceof Authentication authentication) || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Une authentification est requise pour s'abonner au suivi GPS.");
        }

        String destination = accessor.getDestination();
        if (destination == null || !destination.matches("/topic/positions/\\d+")) {
            throw new AccessDeniedException("Seuls les topics de positions GPS sont accessibles.");
        }
    }

    // Appelé après l'envoi : sert seulement à écrire une trace dans les logs (mode debug).
    @Override
    public void postSend(Message<?> message, MessageChannel channel, boolean sent) {
        if (sent) {
            StompHeaderAccessor accessor = StompHeaderAccessor.wrap(message);
            log.debug("WebSocket message sent: {}", accessor.getMessageType());
        }
    }
}