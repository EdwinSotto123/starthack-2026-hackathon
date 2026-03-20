Documento del Reto: Audit-Ready Autonomous Sourcing Agent
1. Información General y Contexto
Empresa Organizadora: ChainIQ

Sobre la Empresa: ChainIQ es un socio global de servicios de adquisiciones (procurement) impulsado por IA. Tienen su sede central en Suiza, operan en más de 49 países y cuentan con un equipo de más de 700 expertos. Se destacan por generar un gran valor de mercado mediante la agrupación de volúmenes para sus clientes globales.

2. Descripción del Problema (Case Summary)
Las grandes organizaciones reciben solicitudes de compra que a menudo están incompletas, son inconsistentes o urgentes. Actualmente, los profesionales de compras deben interpretar manualmente estas solicitudes, aplicar las reglas internas, comparar proveedores y, posteriormente, justificar sus decisiones para las auditorías.

Puntos de dolor: El proceso es manual, difícil de escalar y depende en gran medida de la experiencia individual de cada empleado. Sin embargo, los equipos deben tomar decisiones rápidas, que cumplan con las políticas y que sean defendibles en una auditoría.

3. El Producto Esperado
El objetivo es construir un prototipo funcional que actúe como un agente de abastecimiento autónomo. Este sistema debe ser capaz de:

Convertir una solicitud de compra no estructurada (texto libre) en requisitos estructurados y defendibles.

Aplicar reglas de adquisiciones empresariales.

Comparar opciones de proveedores.

Identificar contradicciones o violaciones a las políticas.

Explicar claramente el razonamiento de su recomendación de forma que sirva para una auditoría.

Demostrar una lógica de escalamiento clara para casos estándar y "casos límite" (edge cases) cuando el sistema no pueda tomar una decisión automatizada con suficiente confianza.

4. Usuarios Objetivo
La solución está pensada para interactuar o beneficiar a:

Gerentes de compras (Procurement managers).

Compradores por categoría (Category buyers).

Revisores de cumplimiento y riesgos (Compliance and risk reviewers).

Partes interesadas del negocio que solicitan las compras (Business stakeholders).

5. Caso de Uso Principal (Core Use Case)
Un stakeholder envía una solicitud de compra en texto libre (Ej. "Necesito 500 laptops en 2 semanas, prefiero al Proveedor X, presupuesto de 400k").

Para resolver esto, el sistema debe cumplir con 7 pasos clave:

Extraer los requisitos estructurados.

Detectar información faltante o contradictoria.

Aplicar las reglas de compras.

Identificar opciones de proveedores que cumplan con las reglas.

Presentar una comparación clasificada (ranking).

Proporcionar un razonamiento claro de la decisión.

Marcar (levantar una alerta) cuando se requiera intervención humana (escalamiento).

6. Impacto en el Negocio (Business Case)
Esta solución busca escalar las operaciones de adquisiciones sin eliminar la supervisión humana, mejorando métricas clave:

Consistencia en la toma de decisiones.

Adherencia al cumplimiento normativo.

Transparencia para auditorías.

Reducción del tiempo del ciclo de compras.

7. Datos y Recursos Proporcionados
Para que los equipos se enfoquen en el razonamiento y el diseño del sistema, se proporcionarán conjuntos de datos en formatos legibles por máquina (JSON / CSV):

requests.json (Solicitudes de compra en texto libre): Incluye casos estándar, con información faltante, con requisitos conflictivos, que exceden umbrales de presupuesto y que referencian proveedores restringidos.

suppliers.csv (Datos maestros de proveedores): Cobertura por categoría, niveles de precios, tiempos de entrega (lead times), información geográfica y banderas básicas de riesgo.

policies.json (Reglas básicas de compras): Umbrales de aprobación, listas de proveedores preferidos, proveedores restringidos y restricciones por categoría.

historical_awards.csv: Decisiones de proveedores pasadas para usar como referencia.

Datos opcionales (Stretch data): Puntuaciones ESG, reglas de residencia de datos y restricciones regulatorias adicionales.

8. Tecnología Permitida
Se proporcionarán créditos de Azure.

Los equipos tienen libertad total para usar cualquier lenguaje de programación, interfaz de usuario (UI), Inteligencia Artificial y/o motores de reglas que consideren apropiados.

9. Retos Opcionales Avanzados (Stretch Use Cases)
Los equipos más avanzados pueden optar por implementar características adicionales (no obligatorias para una entrega válida):

Hacer cumplir restricciones geográficas o regulatorias.

Simular la lógica de enrutamiento de aprobaciones.

Implementar un sistema de puntuación de confianza (confidence scoring).

Generar un documento de auditoría estructurado como output final.