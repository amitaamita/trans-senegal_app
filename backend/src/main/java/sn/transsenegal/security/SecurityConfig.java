package sn.transsenegal.security;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le "règlement" de sécurité de toute l'API. Il dit :
 *  - quelles adresses sont ouvertes à tous, lesquelles demandent d'être connecté,
 *    et lesquelles sont réservées à un rôle (ADMINISTRATEUR, COMPAGNIE, CHAUFFEUR...) ;
 *  - que l'application est "stateless" (aucune session serveur : seul le jeton JWT compte) ;
 *  - que les mots de passe sont hachés avec BCrypt ;
 *  - quels sites (CORS) ont le droit d'appeler l'API depuis le navigateur.
 * Parcours d'une requête : JwtAuthenticationFilter lit le jeton -> SecurityConfig vérifie
 * le rôle pour l'adresse demandée -> le contrôleur s'exécute (ou erreur 401 / 403).
 * QUI L'UTILISE : Spring Security le lit automatiquement au démarrage.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
// @EnableMethodSecurity : permet en plus de protéger une méthode précise
// d'un contrôleur avec @PreAuthorize (contrôle au niveau de la méthode).
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final UserDetailsService userDetailsService;

    // Liste des sites autorisés à appeler l'API, séparés par des virgules.
    // En développement : http://localhost:4200 (le serveur Angular).
    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // CSRF désactivé : cette attaque vise les cookies de session. Ici on n'utilise
                // pas de session ni de cookie d'authentification, mais un jeton envoyé à la main
                // dans l'en-tête Authorization, donc la protection CSRF n'est pas utile.
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                // STATELESS : le serveur ne garde aucune session en mémoire. Chaque requête
                // doit apporter son jeton. Avantage : simple, et plusieurs serveurs possibles.
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Utilisateur non connecté sur une adresse protégée : on répond 401 (Unauthorized).
                // Le front Angular sait alors qu'il faut renvoyer vers la page de connexion.
                .exceptionHandling(ex -> ex.authenticationEntryPoint(
                        (request, response, e) -> response.sendError(jakarta.servlet.http.HttpServletResponse.SC_UNAUTHORIZED)))
                // Les règles d'accès. IMPORTANT : elles sont lues dans l'ordre, de haut en bas,
                // et la PREMIÈRE règle qui correspond à l'adresse gagne.
                // permitAll() = ouvert à tous ; authenticated() = être connecté ;
                // hasRole("X") = être connecté avec le rôle X (ROLE_X dans le jeton).
                .authorizeHttpRequests(auth -> auth
                        // Page d'erreur interne : sans elle, un accès interdit (403) devenait 401 et déconnectait l'utilisateur
                        .requestMatchers("/error").permitAll()
                        // "/api/auth/me" (mon profil) est placé AVANT "/api/auth/**" pour exiger
                        // la connexion ; le reste de /api/auth (connexion, inscription) est public.
                        .requestMatchers("/api/auth/me").authenticated()
                        .requestMatchers("/api/auth/**").permitAll()
                        // Abandon d'une réservation en attente : ouvert sans jeton (seulement en POST).
                        .requestMatchers(HttpMethod.POST, "/api/reservations/*/abandon").permitAll()
                        // Recherche de trajets et pages publiques : un visiteur peut chercher
                        // un bus sans avoir de compte.
                        .requestMatchers("/api/trajets/**").permitAll()
                        .requestMatchers("/api/public/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/trajets/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/gares/**").permitAll()
                        // Création, modification et suppression des gares, véhicules et chauffeurs : administrateur seulement
                        .requestMatchers(HttpMethod.POST, "/api/gares/**", "/api/vehicules/**", "/api/chauffeurs/**").hasRole("ADMINISTRATEUR")
                        .requestMatchers(HttpMethod.PUT, "/api/gares/**", "/api/vehicules/**", "/api/chauffeurs/**").hasRole("ADMINISTRATEUR")
                        .requestMatchers(HttpMethod.DELETE, "/api/gares/**", "/api/vehicules/**", "/api/chauffeurs/**").hasRole("ADMINISTRATEUR")
                        // Position GPS du bus : tout le monde peut la LIRE (suivi passager),
                        // mais seul un CHAUFFEUR peut l'ENVOYER (POST).
                        .requestMatchers(HttpMethod.GET, "/api/position/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/position/**").hasRole("CHAUFFEUR")
                        // Connexion WebSocket (temps réel) : l'adresse HTTP /ws est ouverte, mais le
                        // contrôle se fait ensuite dans PositionWebSocketHandler (jeton exigé au CONNECT
                        // STOMP, et le client peut seulement s'abonner, jamais publier).
                        .requestMatchers("/ws/**").permitAll()
                        .requestMatchers("/actuator/**").permitAll()
                        // Chaque espace est réservé à son rôle : un passager qui appelle /api/admin/...
                        // reçoit 403 (Forbidden = connecté mais pas autorisé).
                        .requestMatchers("/api/admin/**").hasRole("ADMINISTRATEUR")
                        .requestMatchers("/api/compagnie/**").hasRole("COMPAGNIE")
                        .requestMatchers("/api/chauffeur/**").hasRole("CHAUFFEUR")
                        // Tout le reste (ex. /api/reservations, /api/billets) : il faut être connecté.
                        .anyRequest().authenticated()
                )
                .userDetailsService(userDetailsService)
                // Notre filtre JWT passe AVANT le filtre standard de Spring :
                // ainsi l'utilisateur est déjà identifié quand les règles ci-dessus sont vérifiées.
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    // BCrypt : algorithme de hachage des mots de passe. En base on ne stocke jamais
    // "passer123" mais une empreinte du type "$2a$10$...". On ne peut pas revenir en arrière ;
    // à la connexion, BCrypt hache le mot de passe saisi et compare les deux empreintes.
    // Un "sel" aléatoire fait que deux mots de passe identiques donnent deux empreintes différentes.
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // L'AuthenticationManager vérifie email + mot de passe lors de la connexion
    // (utilisé par AuthService avant de fabriquer le jeton).
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration) throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }

    // CORS : par défaut, un navigateur refuse qu'une page venue de localhost:4200 (Angular)
    // appelle une API sur localhost:8080 (Spring), car ce sont deux "origines" différentes.
    // Ici on autorise explicitement les origines listées, les méthodes HTTP et les en-têtes
    // utiles (dont Authorization pour le jeton). setMaxAge(3600) : le navigateur garde
    // cette autorisation en mémoire 1 heure.
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(Arrays.stream(allowedOrigins.split(","))
            .map(String::trim)
            .filter(origin -> !origin.isEmpty())
            .toList());
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(Arrays.asList("Authorization", "Content-Type", "X-Requested-With", "Accept", "Origin", "Cache-Control"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}