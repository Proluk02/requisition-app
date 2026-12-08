Bonjour {{ $adminName }},

Voici la synthèse globale des réquisitions et des Payment Requests arrêtée au {{ $reportDate }}.

SITUATION GLOBALE :
- En attente : {{ $globalStats['pending_count'] ?? 0 }}
- Hors délai (>48h) : {{ $globalStats['delayed_count'] ?? 0 }}
- Traitées (dernières 24h) : {{ $globalStats['treated_24h_count'] ?? 0 }}
- Payment Requests : {{ $globalStats['pr_count'] ?? 0 }}
- Rapports utilisateurs expédiés : {{ count($dispatchLog) }}

Accéder au tableau de bord pour le détail : {{ $dashboardUrl }}

--
Bon Pasteur Kolwezi A.S.B.L.
Système de Gestion des Réquisitions