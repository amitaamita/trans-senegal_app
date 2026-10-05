package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import sn.transsenegal.enums.Role;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class UtilisateurAdminDTO {
    private Long id;
    private String nom;
    private String prenom;
    private String email;
    private Role role;
    private Boolean actif;
    private LocalDateTime dateCreation;
}