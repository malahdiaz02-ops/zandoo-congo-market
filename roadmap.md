# Zandoo roadmap

- [ ] Page Boutique uniquement : champs autorisés, page publique, gestion vendeur, lien accueil et tests 320/384/390/1280 px
- [ ] Boutique : gestion et couverture avec un vrai compte vendeur — disponibilité de la session à vérifier

- [x] Favoris : une seule table privée, cœur, page /favoris ; isolation de deux identités réelles testée en transaction annulée ; 39 tests et 12 configurations navigateur réussis
- [ ] Favoris : parcours connecté réel depuis le navigateur — session du Supabase externe indisponible ; parcours testé avec réponses Auth/Favoris simulées

- [x] Vérifier l'absence des pages Favoris, Boutique avec couverture, Produit et Stats ; appliquer uniquement les cinq corrections responsive et tester 320/384/390/1280 px

- [x] Sécuriser la base (rôles, approbation admin, publication bloquée)
- [x] Autoriser une nouvelle demande vendeur après un refus
- [x] Accueil : logo, recherche, catégories, produits publiés (prix CDF, WhatsApp)
- [x] Inscription / Connexion
- [x] Espace Vendeur : demande, statut, ajout de produits (nom, prix, photo, stock)
- [x] Espace Admin : demandes (Approuver/Refuser), boutiques (Suspendre/Réactiver)
- [x] Mot de passe divulgué : message français dans les 3 formulaires
- [x] Nouveau mot de passe : 8 caractères minimum avec au moins 1 lettre et 1 chiffre dans Inscription, Réinitialisation et Paramètres
- [x] Photos privées : accès public contrôlé par produit Publié et boutique active ; règles de stockage vérifiées
- [ ] Ajout produit avec photo et Masquer / Publier connecté : session Supabase externe indisponible ici
- [x] Suivi des contacts WhatsApp (table contacts, enregistré avant d'ouvrir WhatsApp)
- [x] Bouton Commander + statuts En attente → Confirmée → Livrée
- [x] Admin : onglet Contacts / Commandes ; statut Gratuit/Premium, jours d'essai, Activer Premium
- [x] Vendeur : ses contacts et commandes, essai 30 jours, bouton Premium 22 000 CDF, Parler à l'Admin (+243817689688)
- [x] Accueil : boutiques Premium en premier avec badge doré
- [x] Fin d'essai : message seulement (confirmé), rien n'est bloqué
- [x] Recherche pro en direct (nom, description, boutique, catégorie, commune) + filtres Catégorie / Prix / Commune / Premium
- [x] Scanner Photo (prendre une photo / galerie → produits similaires par catégorie + mots-clés)
- [x] Commune des boutiques (accord donné) : choix dans l'Espace Vendeur
- [x] Mot de passe oublié : email Supabase et page publique de réinitialisation
- [x] Paramètres : profil, changement de mot de passe, commune vendeur, aide et déconnexion
- [ ] Livraison réelle du lien email et parcours Paramètres connecté : session Supabase externe indisponible ici ; autoriser les URLs de retour dans Supabase
