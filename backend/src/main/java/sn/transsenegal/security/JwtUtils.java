package sn.transsenegal.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est la "boîte à outils" du jeton JWT (JSON Web Token).
 * Un JWT est une petite chaîne de texte remise à l'utilisateur après sa connexion.
 * Il contient : l'email (le "subject"), le rôle et l'userId (ajoutés par AuthService),
 * la date de création et la date d'expiration. Il est signé avec une clé secrète
 * (algorithme HS256) : si quelqu'un modifie le jeton, la signature ne correspond plus.
 * QUI L'UTILISE : AuthService (créer le jeton à la connexion / inscription)
 * et JwtAuthenticationFilter (lire et vérifier le jeton à chaque requête).
 */
@Component
@RequiredArgsConstructor
public class JwtUtils {

    // Clé de secours utilisée seulement en développement (voir application.yml).
    // En production elle est interdite : voir validateProductionSecret() plus bas.
    private static final String DEVELOPMENT_SECRET = "TransSenegalSecretKey2024ForJwtTokenGeneration";

    // Clé secrète qui sert à signer les jetons. Lue dans application.yml
    // (variable d'environnement JWT_SECRET si elle existe).
    @Value("${app.jwt.secret}")
    private String jwtSecret;

    // Durée de validité du jeton en millisecondes : 86400000 ms = 24 heures.
    // Après 24 h, l'utilisateur doit se reconnecter.
    @Value("${app.jwt.expiration}")
    private long jwtExpiration;

    private final Environment environment;

    // @PostConstruct : exécuté une fois au démarrage, juste après la création de l'objet.
    // En profil "prod" seulement, on refuse de démarrer si la clé est la clé de démo
    // ou si elle est trop courte (moins de 64 octets en Base64). Sécurité : une clé
    // faible permettrait de fabriquer de faux jetons.
    @PostConstruct
    void validateProductionSecret() {
        if (!environment.matchesProfiles("prod")) {
            return;
        }

        try {
            if (DEVELOPMENT_SECRET.equals(jwtSecret) || Decoders.BASE64.decode(jwtSecret).length < 64) {
                throw new IllegalStateException("JWT_SECRET must be a Base64 secret containing at least 64 random bytes in production.");
            }
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("JWT_SECRET must be a valid Base64 secret in production.", exception);
        }
    }

    // Transforme le texte secret en vraie clé cryptographique HMAC.
    // En prod le secret est écrit en Base64, en dev c'est du texte simple.
    private SecretKey getSigningKey() {
        byte[] keyBytes = environment.matchesProfiles("prod")
                ? Decoders.BASE64.decode(jwtSecret)
                : jwtSecret.getBytes(StandardCharsets.UTF_8);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(UserDetails userDetails) {
        Map<String, Object> claims = new HashMap<>();
        return createToken(claims, userDetails.getUsername());
    }

    // Version utilisée par AuthService : extraClaims contient "role" et "userId",
    // ce qui permet au front Angular de savoir qui est connecté sans redemander au serveur.
    public String generateToken(UserDetails userDetails, Map<String, Object> extraClaims) {
        return createToken(extraClaims, userDetails.getUsername());
    }

    // Fabrique le jeton : données (claims) + email (subject) + date de création
    // + date d'expiration (maintenant + 24 h), puis signature HS256 avec la clé secrète.
    // compact() donne la chaîne finale "xxxxx.yyyyy.zzzzz" (en-tête.contenu.signature).
    private String createToken(Map<String, Object> claims, String subject) {
        return Jwts.builder()
                .claims(claims)
                .subject(subject)
                .issuedAt(new Date(System.currentTimeMillis()))
                .expiration(new Date(System.currentTimeMillis() + jwtExpiration))
                .signWith(getSigningKey(), Jwts.SIG.HS256)
                .compact();
    }

    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    // Lit le contenu du jeton EN VÉRIFIANT la signature (verifyWith).
    // Si le jeton a été trafiqué ou est expiré, la bibliothèque lève une exception.
    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }

    // Le jeton est valide si l'email qu'il contient est bien celui de l'utilisateur
    // trouvé en base ET s'il n'est pas expiré.
    public boolean validateToken(String token, UserDetails userDetails) {
        final String username = extractUsername(token);
        return (username.equals(userDetails.getUsername()) && !isTokenExpired(token));
    }
}