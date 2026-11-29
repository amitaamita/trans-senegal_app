package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Activite;
import sn.transsenegal.repository.ActiviteRepository;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service tient le « journal d'activité » de l'application.
 * Quand il se passe quelque chose d'important (inscription, connexion, réservation payée),
 * on enregistre une ligne dans la table des activités.
 * L'administrateur voit ensuite les 20 dernières activités sur son tableau de bord.
 * QUI L'APPELLE : AuthService (inscription, connexion) et PaiementService (paiement réussi)
 *   pour écrire ; AdminController (/api/admin) pour lire la liste.
 * DANS LE PARCOURS : en arrière-plan des actions importantes ; visible seulement
 *   sur le tableau de bord de l'administrateur.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ActiviteService {

    private final ActiviteRepository activiteRepository;

    /**
     * Enregistre une nouvelle activité dans le journal.
     * Reçoit : le type (ex. "INSCRIPTION", "CONNEXION", "RESERVATION"), un message lisible
     * (ex. "Connexion de PASSAGER : Awa Ndiaye"), l'email et le nom de la personne concernée.
     * Ne renvoie rien : on remplit un objet Activite et on le sauvegarde en base.
     * @Transactional : l'écriture se fait dans une « transaction », c'est-à-dire en un seul bloc :
     * si une erreur arrive au milieu, rien n'est enregistré à moitié.
     */
    @Transactional
    public void enregistrerActivite(String type, String message, String utilisateurEmail, String utilisateurNom) {
        Activite activite = new Activite();
        activite.setType(type);
        activite.setMessage(message);
        activite.setUtilisateurEmail(utilisateurEmail);
        activite.setUtilisateurNom(utilisateurNom);
        activiteRepository.save(activite);
        log.info("Activité enregistrée: {} - {}", type, message);
    }

    /**
     * Version courte : même chose, mais sans utilisateur associé (activité « système »).
     * Elle appelle simplement la méthode du dessus avec null pour l'email et le nom.
     */
    @Transactional
    public void enregistrerActivite(String type, String message) {
        enregistrerActivite(type, message, null, null);
    }

    /**
     * Renvoie les 20 activités les plus récentes (de la plus récente à la plus ancienne).
     * Utilisé par le tableau de bord de l'administrateur.
     * readOnly = true : on ne fait que lire, rien n'est modifié en base.
     * Spring Data JPA (la couche qui fait le lien entre les objets Java et les tables PostgreSQL)
     * fabrique tout seul la requête SQL à partir du nom de la méthode findTop20ByOrderByDateCreationDesc.
     */
    @Transactional(readOnly = true)
    public List<Activite> getRecentesActivites() {
        return activiteRepository.findTop20ByOrderByDateCreationDesc();
    }
}
