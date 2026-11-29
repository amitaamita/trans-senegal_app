package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.*;
import sn.transsenegal.enums.Role;
import sn.transsenegal.enums.StatutBillet;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.enums.StatutTransaction;
import sn.transsenegal.repository.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service calcule les chiffres du tableau de bord de l'administrateur :
 * utilisateurs par rôle, trajets par statut, réservations confirmées, billets par statut,
 * transactions, revenus, nombre de gares, véhicules, chauffeurs et compagnies.
 * Il ne modifie rien : il compte et additionne ce qui est déjà en base.
 * QUI L'APPELLE : AdminController (/api/admin), appelé par l'écran « tableau de bord »
 *   de l'espace administrateur Angular.
 * DANS LE PARCOURS : quand l'administrateur se connecte et ouvre son tableau de bord.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UtilisateurRepository utilisateurRepository;
    private final TrajetRepository trajetRepository;
    private final ReservationRepository reservationRepository;
    private final BilletRepository billetRepository;
    private final TransactionRepository transactionRepository;
    private final GareRepository gareRepository;
    private final VehiculeRepository vehiculeRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final CompagnieRepository compagnieRepository;

    /**
     * Construit toutes les statistiques du tableau de bord.
     * Ne reçoit rien. Renvoie une Map (un « dictionnaire » clé → valeur) que Angular lit
     * directement, ex. "trajetsPlanifies" → 12, "revenus" → 85000.
     * Étapes :
     *  1. compter les utilisateurs (total, admins, passagers, compagnies, chauffeurs) ;
     *  2. compter les trajets PLANIFIE / EN_COURS / TERMINE ;
     *  3. compter les réservations confirmées et les billets selon leur statut ;
     *  4. compter les transactions et calculer les revenus (RG49) ;
     *  5. compter les gares, véhicules, chauffeurs et compagnies.
     * readOnly = true : lecture seule, aucune donnée n'est modifiée.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getDashboard() {
        Map<String, Object> dashboard = new HashMap<>();

        // Étape 1 : les utilisateurs. Compagnies et chauffeurs ont leur propre table, on les compte
        // directement. Pour les admins et les passagers, on parcourt tous les utilisateurs et on regarde leur rôle.
        // User stats
        long totalUsers = utilisateurRepository.count();
        dashboard.put("totalUtilisateurs", totalUsers);

        long countAdmin = 0;
        long countCompagnie = compagnieRepository.count();
        long countChauffeur = chauffeurRepository.count();
        long countPassager = 0;

        List<Utilisateur> allUsers = utilisateurRepository.findAll();
        for (Utilisateur u : allUsers) {
            if (u.getRole() == Role.ADMINISTRATEUR) countAdmin++;
            else if (u.getRole() == Role.PASSAGER) countPassager++;
        }

        dashboard.put("countAdmin", countAdmin);
        dashboard.put("countCompagnie", countCompagnie);
        dashboard.put("countChauffeur", countChauffeur);
        dashboard.put("countPassager", countPassager);

        // Étape 2 : nombre de trajets dans chaque statut
        // (PLANIFIE = pas encore parti, EN_COURS = en route, TERMINE = arrivé).
        // Trip stats
        long trajetsPlanifies = trajetRepository.countByStatut(StatutTrajet.PLANIFIE);
        long trajetsEnCours = trajetRepository.countByStatut(StatutTrajet.EN_COURS);
        long trajetsTermines = trajetRepository.countByStatut(StatutTrajet.TERMINE);
        dashboard.put("trajetsPlanifies", trajetsPlanifies);
        dashboard.put("trajetsEnCours", trajetsEnCours);
        dashboard.put("trajetsTermines", trajetsTermines);
        dashboard.put("totalTrajets", trajetRepository.count());

        // Étape 3 : réservations et billets. Billet VALIDE = pas encore scanné ; UTILISE = scanné
        // à l'embarquement (RG51) ; EXPIRE = trajet terminé sans scan (RG33) ; ANNULE = annulé.
        // Reservation & ticket stats
        // Seules les réservations confirmées (payées) sont comptées, comme pour les revenus
        dashboard.put("totalReservations", reservationRepository.countByStatut(StatutReservation.CONFIRMEE));
        long billetsValides = billetRepository.countByStatut(StatutBillet.VALIDE);
        dashboard.put("billetsValides", billetsValides);
        // "billetsConfirmes" reprend la même valeur que "billetsValides", sous un deuxième nom de clé.
        dashboard.put("billetsConfirmes", billetsValides);
        dashboard.put("billetsUtilises", billetRepository.countByStatut(StatutBillet.UTILISE));
        dashboard.put("billetsExpirees", billetRepository.countByStatut(StatutBillet.EXPIRE));
        dashboard.put("billetsAnnules", billetRepository.countByStatut(StatutBillet.ANNULE));

        // Étape 4 : RG49 - les revenus ne comptent QUE les transactions EFFECTUEE (paiement réussi).
        // Une transaction ECHOUEE ne rapporte rien. sumMontantByStatut fait la somme en SQL ;
        // s'il n'y a encore aucune transaction, la base renvoie null, d'où le remplacement par 0 plus bas.
        // Transaction stats & Revenus
        long transactionsEffectuees = transactionRepository.countByStatut(StatutTransaction.EFFECTUEE);
        long transactionsEchouees = transactionRepository.countByStatut(StatutTransaction.ECHOUEE);
        dashboard.put("transactionsEffectuees", transactionsEffectuees);
        dashboard.put("transactionsEchouees", transactionsEchouees);

        BigDecimal revenus = transactionRepository.sumMontantByStatut(StatutTransaction.EFFECTUEE);
        dashboard.put("revenus", revenus != null ? revenus : BigDecimal.ZERO);

        // Étape 5 : l'infrastructure (gares, véhicules, chauffeurs, compagnies).
        // Infrastructure
        dashboard.put("totalGares", gareRepository.count());
        dashboard.put("totalVehicules", vehiculeRepository.count());
        dashboard.put("totalChauffeurs", countChauffeur);
        dashboard.put("totalCompagnies", countCompagnie);

        log.info("Dashboard stats récupérées avec succès (utilisateurs: {}, revenus: {})", totalUsers, revenus);
        return dashboard;
    }
}
