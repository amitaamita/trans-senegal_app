package sn.transsenegal.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.repository.UtilisateurRepository;

import java.util.Collections;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Spring Security ne connaît pas notre table "utilisateurs". Cette classe fait le pont :
 * à partir d'un email, elle va chercher l'utilisateur en base et le traduit en objet
 * "UserDetails" (email, mot de passe haché BCrypt, rôle) que Spring sait manipuler.
 * Ici, l'email sert d'identifiant de connexion (le "username" de Spring).
 * QUI L'UTILISE : Spring Security lors de la connexion (vérification du mot de passe)
 * et JwtAuthenticationFilter à chaque requête portant un jeton.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UtilisateurRepository utilisateurRepository;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        Utilisateur utilisateur = utilisateurRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("Utilisateur non trouvé avec l'email: " + email));

        // Un compte désactivé par l'administrateur (actif = false) ne peut plus se connecter,
        // et ses anciens jetons deviennent inutilisables.
        if (!utilisateur.getActif()) {
            throw new UsernameNotFoundException("Compte désactivé pour l'email: " + email);
        }

        // Le rôle est préfixé par "ROLE_" (ex. Role.CHAUFFEUR devient "ROLE_CHAUFFEUR") :
        // c'est la convention de Spring, nécessaire pour que hasRole("CHAUFFEUR") fonctionne
        // dans SecurityConfig. Les trois "true" = compte non expiré, identifiants non expirés,
        // compte non verrouillé.
        return new User(
                utilisateur.getEmail(),
                utilisateur.getMotDePasse(),
                utilisateur.getActif(),
                true,
                true,
                true,
                Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + utilisateur.getRole().name()))
        );
    }
}