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

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboard() {
        Map<String, Object> dashboard = new HashMap<>();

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

        // Trip stats
        long trajetsPlanifies = trajetRepository.countByStatut(StatutTrajet.PLANIFIE);
        long trajetsEnCours = trajetRepository.countByStatut(StatutTrajet.EN_COURS);
        long trajetsTermines = trajetRepository.countByStatut(StatutTrajet.TERMINE);
        dashboard.put("trajetsPlanifies", trajetsPlanifies);
        dashboard.put("trajetsEnCours", trajetsEnCours);
        dashboard.put("trajetsTermines", trajetsTermines);
        dashboard.put("totalTrajets", trajetRepository.count());

        // Reservation & ticket stats
        // Seules les réservations confirmées (payées) sont comptées, comme pour les revenus
        dashboard.put("totalReservations", reservationRepository.countByStatut(StatutReservation.CONFIRMEE));
        long billetsValides = billetRepository.countByStatut(StatutBillet.VALIDE);
        dashboard.put("billetsValides", billetsValides);
        dashboard.put("billetsConfirmes", billetsValides);
        dashboard.put("billetsUtilises", billetRepository.countByStatut(StatutBillet.UTILISE));
        dashboard.put("billetsExpirees", billetRepository.countByStatut(StatutBillet.EXPIRE));
        dashboard.put("billetsAnnules", billetRepository.countByStatut(StatutBillet.ANNULE));

        // Transaction stats & Revenus
        long transactionsEffectuees = transactionRepository.countByStatut(StatutTransaction.EFFECTUEE);
        long transactionsEchouees = transactionRepository.countByStatut(StatutTransaction.ECHOUEE);
        dashboard.put("transactionsEffectuees", transactionsEffectuees);
        dashboard.put("transactionsEchouees", transactionsEchouees);

        BigDecimal revenus = transactionRepository.sumMontantByStatut(StatutTransaction.EFFECTUEE);
        dashboard.put("revenus", revenus != null ? revenus : BigDecimal.ZERO);

        // Infrastructure
        dashboard.put("totalGares", gareRepository.count());
        dashboard.put("totalVehicules", vehiculeRepository.count());
        dashboard.put("totalChauffeurs", countChauffeur);
        dashboard.put("totalCompagnies", countCompagnie);

        log.info("Dashboard stats récupérées avec succès (utilisateurs: {}, revenus: {})", totalUsers, revenus);
        return dashboard;
    }
}
