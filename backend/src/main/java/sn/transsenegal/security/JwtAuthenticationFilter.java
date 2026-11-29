package sn.transsenegal.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le "contrôleur à l'entrée" : ce filtre s'exécute une fois pour CHAQUE requête
 * HTTP (OncePerRequestFilter), avant d'arriver aux contrôleurs.
 * Il lit l'en-tête "Authorization: Bearer <jeton>", vérifie le jeton avec JwtUtils,
 * puis dit à Spring Security "cette requête vient de tel utilisateur avec tel rôle".
 * Sans jeton (ou jeton invalide), la requête continue quand même, mais comme anonyme :
 * c'est ensuite SecurityConfig qui décide si l'adresse est permise ou non.
 * QUI L'UTILISE : SecurityConfig l'ajoute à la chaîne de filtres (addFilterBefore).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtUtils jwtUtils;
    private final UserDetailsService userDetailsService;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        try {
            String jwt = extractJwtFromRequest(request);

            // 1) Un jeton est présent : on lit l'email qu'il contient.
            if (StringUtils.hasText(jwt)) {
                String username = jwtUtils.extractUsername(jwt);

                // 2) On recharge l'utilisateur depuis la base (CustomUserDetailsService) :
                //    ainsi un compte désactivé entre-temps est refusé même avec un jeton encore valide.
                if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                    UserDetails userDetails = userDetailsService.loadUserByUsername(username);

                    // 3) Jeton valide : on range l'utilisateur et ses rôles (ex. ROLE_PASSAGER)
                    //    dans le SecurityContext. Pour le reste de la requête, Spring sait qui est connecté.
                    if (jwtUtils.validateToken(jwt, userDetails)) {
                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(
                                        userDetails,
                                        null,
                                        userDetails.getAuthorities()
                                );
                        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(authentication);
                        log.debug("Utilisateur authentifié: {}", username);
                    }
                }
            }
        // Jeton expiré, trafiqué ou compte introuvable : on note l'erreur dans les logs
        // et on laisse la requête continuer en anonyme (pas de plantage).
        } catch (Exception e) {
            log.error("Impossible de définir l'authentification utilisateur: {}", e.getMessage());
        }

        // On passe la main au filtre suivant (puis au contrôleur).
        filterChain.doFilter(request, response);
    }

    // Le front Angular envoie : Authorization: Bearer eyJhbGciOi...
    // On enlève les 7 caractères "Bearer " pour garder seulement le jeton.
    private String extractJwtFromRequest(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}