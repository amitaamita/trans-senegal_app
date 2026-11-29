package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.AuthRequest;
import sn.transsenegal.dto.AuthResponse;
import sn.transsenegal.dto.InscriptionRequest;
import sn.transsenegal.dto.ProfilRequest;
import sn.transsenegal.entity.*;
import sn.transsenegal.enums.Role;
import sn.transsenegal.repository.*;
import sn.transsenegal.security.JwtUtils;

import java.util.HashMap;
import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service gère le compte utilisateur : inscription, connexion, lecture de l'utilisateur
 * connecté et modification du profil.
 * À l'inscription et à la connexion, il fabrique un « token JWT » : une sorte de badge signé
 * que le navigateur garde et renvoie à chaque requête pour prouver qui il est.
 * QUI L'APPELLE : AuthController (/api/auth), depuis les écrans Angular d'inscription,
 *   de connexion et de profil. getCurrentUser() est aussi utilisé par d'autres contrôleurs
 *   (réservation, contrôle, position, espace compagnie) pour savoir qui fait la requête.
 * DANS LE PARCOURS : tout au début (création du compte, connexion), puis à chaque action
 *   qui a besoin de savoir qui est connecté.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UtilisateurRepository utilisateurRepository;
    private final PassagerRepository passagerRepository;
    private final CompagnieRepository compagnieRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtUtils jwtUtils;
    private final ActiviteService activiteService;

    /**
     * Inscription d'un nouvel utilisateur (passager, compagnie ou chauffeur).
     * Reçoit : le formulaire d'inscription (nom, prénom, email, téléphone, mot de passe, rôle).
     * Renvoie : un AuthResponse avec le token JWT et les infos du compte : l'utilisateur
     * est donc connecté directement après son inscription.
     * Étapes :
     *  1. vérifier que l'email (RG02) et le téléphone (RG03) ne sont pas déjà pris ;
     *  2. chiffrer le mot de passe avec BCrypt (RG04) ;
     *  3. créer le bon type de compte selon le rôle choisi et l'enregistrer ;
     *  4. fabriquer le token JWT ;
     *  5. noter l'inscription dans le journal d'activité ;
     *  6. renvoyer la réponse à Angular.
     * @Transactional : tout est fait en un seul bloc ; en cas d'erreur, rien n'est enregistré.
     */
    @Transactional
    public AuthResponse inscription(InscriptionRequest request) {
        // Étape 1 : RG02 (email unique) et RG03 (téléphone unique). Si l'un des deux est déjà utilisé,
        // l'inscription s'arrête et l'utilisateur voit « Un compte avec cet email existe déjà »
        // (ou « Un compte avec ce numéro de téléphone existe déjà »).
        // Le format +221 est appliqué par l'entité Utilisateur (normaliserTelephone).
        if (utilisateurRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Un compte avec cet email existe déjà");
        }
        if (utilisateurRepository.existsByTelephone(request.getTelephone())) {
            throw new RuntimeException("Un compte avec ce numéro de téléphone existe déjà");
        }

        // Étape 2 : RG04 - on ne stocke jamais le mot de passe en clair. BCrypt le transforme en une
        // suite illisible (ex. "$2a$10$Xk..."), impossible à « déchiffrer », même pour l'administrateur.
        String encodedPassword = passwordEncoder.encode(request.getMotDePasse());
        Utilisateur utilisateur;

        // Étape 3 : selon le rôle choisi, on crée un Passager, une Compagnie ou un Chauffeur.
        // Ces trois classes héritent de Utilisateur (elles partagent nom, email, téléphone...).
        // Le compte est actif dès sa création.
        switch (request.getRole()) {
            case PASSAGER -> {
                Passager passager = new Passager();
                passager.setNom(request.getNom());
                passager.setPrenom(request.getPrenom());
                passager.setEmail(request.getEmail());
                passager.setTelephone(request.getTelephone());
                passager.setMotDePasse(encodedPassword);
                passager.setRole(Role.PASSAGER);
                passager.setActif(true);
                utilisateur = passagerRepository.save(passager);
            }
            case COMPAGNIE -> {
                Compagnie compagnie = new Compagnie();
                compagnie.setNom(request.getNom());
                compagnie.setPrenom(request.getPrenom());
                compagnie.setEmail(request.getEmail());
                compagnie.setTelephone(request.getTelephone());
                compagnie.setMotDePasse(encodedPassword);
                compagnie.setRole(Role.COMPAGNIE);
                compagnie.setActif(true);
                // Nom commercial par défaut, ex. nom "Diallo" → "Diallo Transport".
                compagnie.setNomCompagnie(request.getNom() + " Transport");
                utilisateur = compagnieRepository.save(compagnie);
            }
            case CHAUFFEUR -> {
                Chauffeur chauffeur = new Chauffeur();
                chauffeur.setNom(request.getNom());
                chauffeur.setPrenom(request.getPrenom());
                chauffeur.setEmail(request.getEmail());
                chauffeur.setTelephone(request.getTelephone());
                chauffeur.setMotDePasse(encodedPassword);
                chauffeur.setRole(Role.CHAUFFEUR);
                chauffeur.setActif(true);
                utilisateur = chauffeurRepository.save(chauffeur);
            }
            // Les autres rôles (ex. ADMINISTRATEUR) ne peuvent pas s'inscrire eux-mêmes.
            default -> throw new RuntimeException("Rôle non autorisé pour l'inscription");
        }

        // Étape 4 : le token JWT contient l'email, le rôle et l'id de l'utilisateur.
        // Angular s'en sert pour savoir quel espace afficher (passager, compagnie, chauffeur).
        Map<String, Object> claims = new HashMap<>();
        claims.put("role", utilisateur.getRole().name());
        claims.put("userId", utilisateur.getId());

        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername(utilisateur.getEmail())
                .password(utilisateur.getMotDePasse())
                .roles(utilisateur.getRole().name())
                .build();

        String token = jwtUtils.generateToken(userDetails, claims);

        // Étape 5 : trace dans le journal d'activité (visible par l'admin).
        log.info("Nouvel utilisateur inscrit: {} avec le rôle {}", utilisateur.getEmail(), utilisateur.getRole());
        activiteService.enregistrerActivite("INSCRIPTION",
                "Nouvel utilisateur " + utilisateur.getRole().name() + " : " + utilisateur.getPrenom() + " " + utilisateur.getNom(),
                utilisateur.getEmail(), utilisateur.getPrenom() + " " + utilisateur.getNom());

        // Étape 6 : réponse envoyée à Angular (token + infos du compte).
        return AuthResponse.builder()
                .token(token)
                .email(utilisateur.getEmail())
                .role(utilisateur.getRole())
                .nom(utilisateur.getNom())
                .prenom(utilisateur.getPrenom())
                .nomCompagnie(resolveNomCompagnie(utilisateur))
                .id(utilisateur.getId())
                .build();
    }

    /**
     * Connexion avec email + mot de passe.
     * Reçoit : l'email et le mot de passe saisis. Renvoie : le token JWT et les infos du compte.
     * Étapes :
     *  1. Spring Security vérifie l'email et compare le mot de passe saisi avec la version
     *     chiffrée BCrypt stockée en base (RG04). Mauvais mot de passe, email inconnu ou compte
     *     désactivé : une erreur est levée et la connexion est refusée ;
     *  2. on retrouve l'utilisateur complet en base ;
     *  3. on fabrique le token JWT ;
     *  4. on note la connexion dans le journal d'activité et on renvoie la réponse.
     */
    @Transactional
    public AuthResponse connexion(AuthRequest request) {
        // Étape 1 : authenticationManager fait toute la vérification (voir CustomUserDetailsService).
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getMotDePasse())
        );

        // On mémorise l'utilisateur authentifié pour la suite de cette requête.
        SecurityContextHolder.getContext().setAuthentication(authentication);

        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        // Étape 2 : l'utilisateur complet (avec son rôle et son id).
        Utilisateur utilisateur = utilisateurRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        // Étape 3 : le token JWT, avec le rôle et l'id dedans.
        Map<String, Object> claims = new HashMap<>();
        claims.put("role", utilisateur.getRole().name());
        claims.put("userId", utilisateur.getId());

        String token = jwtUtils.generateToken(userDetails, claims);

        // Étape 4 : trace dans le journal, puis réponse à Angular.
        log.info("Connexion réussie: {}", utilisateur.getEmail());
        activiteService.enregistrerActivite("CONNEXION",
                "Connexion de " + utilisateur.getRole().name() + " : " + utilisateur.getPrenom() + " " + utilisateur.getNom(),
                utilisateur.getEmail(), utilisateur.getPrenom() + " " + utilisateur.getNom());

        return AuthResponse.builder()
                .token(token)
                .email(utilisateur.getEmail())
                .role(utilisateur.getRole())
                .nom(utilisateur.getNom())
                .prenom(utilisateur.getPrenom())
                .nomCompagnie(resolveNomCompagnie(utilisateur))
                .id(utilisateur.getId())
                .build();
    }

    /**
     * Renvoie l'utilisateur qui a envoyé la requête en cours.
     * Comment ? Le filtre JWT a déjà lu le token et placé l'utilisateur dans le
     * SecurityContextHolder (la « mémoire » de Spring Security pour la requête en cours).
     * On y récupère son email, puis on va chercher l'utilisateur complet en base.
     * Exception : « Aucun utilisateur authentifié » si personne n'est connecté (pas de token valide).
     */
    @Transactional(readOnly = true)
    public Utilisateur getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || authentication.getPrincipal().equals("anonymousUser")) {
            throw new RuntimeException("Aucun utilisateur authentifié");
        }
        String email = authentication.getName();
        return utilisateurRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
    }

    /**
     * Modification du profil par l'utilisateur connecté.
     * Reçoit : nom, prénom, email, téléphone. Renvoie : un NOUVEAU token JWT et les infos à jour.
     * Pourquoi un nouveau token ? Parce que l'email, qui sert d'identifiant dans le token, a pu changer.
     * Étapes :
     *  1. retrouver l'utilisateur connecté et nettoyer les valeurs saisies ;
     *  2. vérifier que le nouvel email (RG02) et le nouveau téléphone (RG03) ne sont pas
     *     déjà utilisés par quelqu'un d'autre ;
     *  3. RG08 : un chauffeur ne peut pas changer son nom ni son prénom ;
     *  4. enregistrer, puis renvoyer un nouveau token.
     */
    @Transactional
    public AuthResponse updateProfil(ProfilRequest request) {
        // Étape 1 : trim() enlève les espaces au début et à la fin. Le téléphone est mis au format
        // +221 (ex. "77 123 45 67" → "+221771234567"). Téléphone non envoyé = chaîne vide.
        Utilisateur utilisateur = getCurrentUser();
        String email = request.getEmail().trim();
        String telephone = request.getTelephone() == null ? "" : Utilisateur.normaliserTelephone(request.getTelephone());

        // Étape 2 : on ne vérifie l'unicité que si la valeur a changé : garder son propre email
        // n'est pas un doublon.
        if (!email.equalsIgnoreCase(utilisateur.getEmail()) && utilisateurRepository.existsByEmail(email)) {
            throw new RuntimeException("Un compte avec cet email existe déjà");
        }
        if (!telephone.isEmpty() && !telephone.equals(utilisateur.getTelephone())
                && utilisateurRepository.existsByTelephone(telephone)) {
            throw new RuntimeException("Un compte avec ce numéro de téléphone existe déjà");
        }

        // Étape 3 : RG08.
        // Le nom d'un chauffeur est géré par sa compagnie
        if (utilisateur.getRole() != Role.CHAUFFEUR) {
            utilisateur.setNom(request.getNom().trim());
            utilisateur.setPrenom(request.getPrenom().trim());
        }
        // Étape 4 : enregistrement. Si le téléphone est vide, on garde l'ancien.
        utilisateur.setEmail(email);
        if (!telephone.isEmpty()) utilisateur.setTelephone(telephone);
        utilisateurRepository.save(utilisateur);

        // Nouveau token fabriqué avec l'email à jour.
        Map<String, Object> claims = new HashMap<>();
        claims.put("role", utilisateur.getRole().name());
        claims.put("userId", utilisateur.getId());
        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername(utilisateur.getEmail())
                .password(utilisateur.getMotDePasse())
                .roles(utilisateur.getRole().name())
                .build();

        return AuthResponse.builder()
                .token(jwtUtils.generateToken(userDetails, claims))
                .email(utilisateur.getEmail())
                .role(utilisateur.getRole())
                .nom(utilisateur.getNom())
                .prenom(utilisateur.getPrenom())
                .nomCompagnie(resolveNomCompagnie(utilisateur))
                .id(utilisateur.getId())
                .build();
    }

    // Renvoie le nom commercial si l'utilisateur est une compagnie (ex. "Diallo Transport"),
    // sinon null. Il est envoyé à Angular dans la réponse de connexion/inscription/profil.
    private String resolveNomCompagnie(Utilisateur utilisateur) {
        if (utilisateur instanceof Compagnie c && c.getNomCompagnie() != null && !c.getNomCompagnie().isBlank()) {
            return c.getNomCompagnie();
        }
        return null;
    }
}
