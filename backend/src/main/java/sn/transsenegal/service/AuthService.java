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

    @Transactional
    public AuthResponse inscription(InscriptionRequest request) {
        if (utilisateurRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Un compte avec cet email existe déjà");
        }
        if (utilisateurRepository.existsByTelephone(request.getTelephone())) {
            throw new RuntimeException("Un compte avec ce numéro de téléphone existe déjà");
        }

        String encodedPassword = passwordEncoder.encode(request.getMotDePasse());
        Utilisateur utilisateur;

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
            default -> throw new RuntimeException("Rôle non autorisé pour l'inscription");
        }

        Map<String, Object> claims = new HashMap<>();
        claims.put("role", utilisateur.getRole().name());
        claims.put("userId", utilisateur.getId());

        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername(utilisateur.getEmail())
                .password(utilisateur.getMotDePasse())
                .roles(utilisateur.getRole().name())
                .build();

        String token = jwtUtils.generateToken(userDetails, claims);

        log.info("Nouvel utilisateur inscrit: {} avec le rôle {}", utilisateur.getEmail(), utilisateur.getRole());
        activiteService.enregistrerActivite("INSCRIPTION",
                "Nouvel utilisateur " + utilisateur.getRole().name() + " : " + utilisateur.getPrenom() + " " + utilisateur.getNom(),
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

    @Transactional
    public AuthResponse connexion(AuthRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getMotDePasse())
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);

        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        Utilisateur utilisateur = utilisateurRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        Map<String, Object> claims = new HashMap<>();
        claims.put("role", utilisateur.getRole().name());
        claims.put("userId", utilisateur.getId());

        String token = jwtUtils.generateToken(userDetails, claims);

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

    @Transactional
    public AuthResponse updateProfil(ProfilRequest request) {
        Utilisateur utilisateur = getCurrentUser();
        String email = request.getEmail().trim();
        String telephone = request.getTelephone() == null ? "" : Utilisateur.normaliserTelephone(request.getTelephone());

        if (!email.equalsIgnoreCase(utilisateur.getEmail()) && utilisateurRepository.existsByEmail(email)) {
            throw new RuntimeException("Un compte avec cet email existe déjà");
        }
        if (!telephone.isEmpty() && !telephone.equals(utilisateur.getTelephone())
                && utilisateurRepository.existsByTelephone(telephone)) {
            throw new RuntimeException("Un compte avec ce numéro de téléphone existe déjà");
        }

        // Le nom d'un chauffeur est géré par sa compagnie
        if (utilisateur.getRole() != Role.CHAUFFEUR) {
            utilisateur.setNom(request.getNom().trim());
            utilisateur.setPrenom(request.getPrenom().trim());
        }
        utilisateur.setEmail(email);
        if (!telephone.isEmpty()) utilisateur.setTelephone(telephone);
        utilisateurRepository.save(utilisateur);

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

    private String resolveNomCompagnie(Utilisateur utilisateur) {
        if (utilisateur instanceof Compagnie c && c.getNomCompagnie() != null && !c.getNomCompagnie().isBlank()) {
            return c.getNomCompagnie();
        }
        return null;
    }
}
