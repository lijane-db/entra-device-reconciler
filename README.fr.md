# Entra Device Reconciler

L’interface, les messages d’erreur et les rapports de la version 1.0.1 sont en anglais.

1. Ouvrir `dist/Entra_Device_Reconciler.html` dans un navigateur récent.
2. Cliquer sur **Load demo** pour essayer les données synthétiques.
3. Importer les CSV Entra et/ou Intune ; AD est facultatif.
4. Vérifier **Column mapping**, la date de référence et les seuils.
5. Cliquer sur **Analyze exports**, examiner les preuves dans **Details**, puis exporter.

La documentation de référence pour GitHub est [README.md](README.md). Les exemples de collecte sont dans [docs/EXPORTS.md](docs/EXPORTS.md).

Le traitement est local. Aucune connexion au tenant ou modification des appareils. Les compteurs portent sur les objets des sources, pas les machines physiques. Une date ancienne ou absente n’est pas une recommandation de suppression.
