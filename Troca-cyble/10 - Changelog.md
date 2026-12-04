# Changelog — Vistoria Cyble

## v3.9.2 (03/12/2026)

### Correção no Carregamento e Sincronização de Agendamentos Pendentes
- **Preservação de IDs e Fallback `PUT` → `POST` (`lib/db.ts`, `app/api/agendamentos/route.ts`):**
  - `PUT /api/agendamentos` agora retorna `404` quando o `id` não existe no banco (em vez de `200` vazio).
  - `salvarAgendamentosLote` atribui IDs negativos temporários para agendamentos pendentes/não sincronizados e preserva IDs positivos reais dos já sincronizados.
  - `sincronizarAgendamentos` faz fallback automático para `POST /api/agendamentos` caso `PUT` retorne `404` ou sem registro, evitando perda de agendamentos pendentes ao carregar da nuvem.

### Performance em Campo e Sincronização ao Retornar ao App (26/11/2026)
- **Paginação Progressiva na Galeria ([GaleriaClient.tsx](file:///c:/Users/Public/Downloads/Vistoria-Cyble-App/app/galeria/GaleriaClient.tsx)):**
  - Renderização em lotes de 30 grupos por vez com botão **"Carregar mais"**, evitando carregar centenas de imagens simultâneas no DOM do celular.
- **Importação em Lote via Web Worker + Limpeza de Previews ([ImportarFotosModal.tsx](file:///c:/Users/Public/Downloads/Vistoria-Cyble-App/components/ImportarFotosModal.tsx)):**
  - Compressão migrada para `comprimirImagemComWorker` (não trava a UI) e revogação garantida de `ObjectURL`s ao trocar pasta, remover grupo ou desmontar.
- **Sincronização Inteligente em Campo ([useVistoriaState.ts](file:///c:/Users/Public/Downloads/Vistoria-Cyble-App/hooks/useVistoriaState.ts)):**
  - Atualização automática de `fotosOnline`, `agendamentos`, `concluidos` e `trocas` ao retornar ao foco (`visibilitychange`) ou reconectar (`online`), com throttle de 60s.

### Blindagem contra Crash de Memória (OOM / "Ah não! Algo deu errado") no PWA e TWA (25/11/2026)
- **Service Worker (`public/sw.js`):**
  - Atualizado para `vistoria-shell-v25` e `vistoria-api-v2` (limpando automaticamente caches antigos acumulados no dispositivo).
  - Bloqueado o cache de URLs externas (como fotos do Vercel Blob) dentro do `CACHE_SHELL` e adicionado limite máximo de entradas (`trimCache`: 120 assets / 25 APIs) para evitar crescimento infinito do `CacheStorage`.
- **Streaming de Backup via Cursor + Cooldown (`lib/db.ts`, `lib/backup.ts`):**
  - `backupDados()` passou a ler fotos via cursor em vez de `db.getAll('fotos')`, evitando carregar todos os Blobs na memória RAM de uma só vez.
  - `deveFazerBackup()` agora respeita status offline e cooldown de 30 minutos após tentativa falha, evitando loop de OOM na inicialização.
- **Limpeza de `ObjectURL`s e Metadados Leves (`components/PhotoEditor.tsx`, `components/BoletimSindicoModal.tsx`, `lib/db.ts`):**
  - Adicionado `URL.revokeObjectURL(...)` no cleanup de `PhotoEditor` e `BoletimSindicoModal`.
  - Criada função `obterMetadadosFotos()` via cursor sem Blobs para o `BoletimSindicoModal`.

### Correção de Erro 401 em `/api/concluidos` nos Agendamentos e Carregamento Inicial (24/11/2026)
- **Bloqueio de chamadas sem autenticação (`hooks/useVistoriaState.ts`, `lib/db.ts`):**
  - `refreshConcluidos` agora aguarda o `pin` estar definido antes de consultar `/api/concluidos` e recarrega automaticamente após o login.
  - `carregarConcluidos`, `syncConcluidosToAPI` e `limparConcluidos` verificam a existência de `vistoria_pin` em `sessionStorage` (e bloqueiam mutações remotas em modo `viewer`), eliminando erros `401` no console.
- **Normalização e Registro de Troca na Agenda (`components/AgendaScreen.tsx`):**
  - `handleToggle` normaliza bloco/apartamento ao concluir/desmarcar um agendamento e registra/remove `dataTroca` e `trocadoPor`.
- **Otimizações de Arquitetura e Performance (`lib/db.ts`, `hooks/useVistoriaState.ts`, `tests/concluidosTrocas.test.ts`):**
  - Deduplicação de chamadas concorrentes (`_concluidosInflight`) em `carregarConcluidos()` para evitar requisições duplicadas a `/api/concluidos` no carregamento inicial.
  - Cache em memória com TTL em `carregarTrocas()` (invalidado em `salvarTrocas`, `registrarTroca` e `removerTroca`), reduzindo leituras no IndexedDB.
  - Estabilização de `refreshStatus` em `useVistoriaState` via `useRef`, eliminando recriação do callback e re-renders em cascata.
  - Adicionada suíte de testes unitários em `tests/concluidosTrocas.test.ts`.

### Exibição de Data da Troca e Técnico Responsável na Lista de Apartamentos (13/11/2026)
- **Identificação de Técnico e Data nos Cards (`components/AptoCard.tsx`, `lib/db.ts`, `hooks/useVistoriaState.ts`):**
  - Adicionados os campos `dataTroca` e `trocadoPor` em `ApartamentoStatus`, exibindo no card de cada apartamento concluído ou com fotos quem realizou a troca e a data (ex.: `Henrique • 06/11/2026`). Apartamentos ainda não trocados permanecem vazios.
  - Persistência offline-first em IndexedDB (`config.trocas`) integrada ao `building_config` na nuvem (`config.trocas` no Neon PostgreSQL), mantendo sincronização entre dispositivos.
  - Backfill histórico no banco de dados atribuindo **`Henrique`** a todos os apartamentos já concluídos desde `12/06/2026`, com datas preenchidas a partir das fotos online (`fotos.data_leitura`) e das pastas locais datadas.
- **Configuração de Técnico Responsável (`lib/settings.ts`, `app/configuracoes/ConfiguracoesClient.tsx`):**
  - Novo campo **"Técnico responsável"** nas Configurações (padrão `Henrique`) para registrar automaticamente quem realizou as próximas trocas ao salvar fotos.

## v3.9.1 (09/11/2026)

### Arquitetura Tri-Plataforma (PWA + TWA + React Native) e Central de Releases
- **Criação da Central de Releases (
eleases/):**
  - Diretório oficial para concentração de todos os instaláveis e pacotes compilados (.apk, .aab).
  - Publicação do instalável **
eleases/cyble-twa-release.apk** (1.25 MB) assinado digitalmente para uso imediato em campo.
  - Documentação em 
eleases/README.md catalogando modelos de distribuição, instruções de instalação e permissões.
- **Scaffolding e Implementação do App Nativo Real (cyble-native/):**
  - **Isolamento de Código:** Criação do diretório cyble-native/ com React Native (Expo Bare SDK 58), garantindo que o código web PWA e a casca TWA permaneçam 100% intactos e sem interferência mútua.
  - **Identificador Exclusivo:** Configurado como com.cyble.nativeapp, permitindo instalação simultânea lado a lado com o TWA (com.cyble.app) no mesmo aparelho Android.
  - **Controle Físico da Câmera (Torch/Lanterna):** Módulo de câmera nativo com suporte a acionamento de lanterna física para medições em caixas de hidrômetro escuras e garagens.
  - **Persistência Local e Sincronização:** Banco de dados offline integrado com AsyncStorage/SQLite espelhando os contratos de dados do IndexedDB, com fila de sincronização em background conectada às rotas de API existentes (/api/status, /api/upload, /api/concluidos).
  - **Interface & Tema:** Reprodução do tema escuro #0C0F14 com badges de status, teclado numérico com feedback tátil (Haptics) e seletor de torres.
- **Correção de Inicialização & Alinhamento Visual PWA/TWA no APK Nativo (`cyble-native/` & `releases/cyble-native-release.apk` v1.1.0):**
  - Instalado `expo-font` (peer dependency obrigatória do `@expo/vector-icons`), `expo-splash-screen` e `expo-system-ui`, eliminando falha de carregamento de ícones em builds release.
  - Corrigido parser de `/api/building-config` em `cyble-native/src/api/client.ts` para ler `{ buildings: [{ config }] }` sem sobrescrever `config.torres` com `undefined`.
  - Aplicada paleta oficial do Cyble PWA/TWA (`#0c0f14`, `#141920`, `#253040` e laranja `#e8823a`), ícone oficial Cyble (`public/icon-512.png`) e splash screen escura.
  - Adicionada página inicial de Torres com progresso geral + barra de navegação inferior (`BottomNav`: Início, Câmera, Galeria, Sync, Config), além das novas telas `GaleriaScreen.tsx` e `ConfigScreen.tsx`.
- **Correção de Inicialização do APK Nativo (`cyble-native/` & `releases/cyble-native-release.apk`):**
  - Desativado o R8 (`android.enableMinifyInReleaseBuilds=false`) que ofuscava `expo.modules.ExpoModulesPackageList` e causava tela vazia na abertura; adicionadas regras `-keep` no `proguard-rules.pro`.
  - Ativada compressão de bibliotecas nativas (`expo.useLegacyPackaging=true`), reduzindo o APK de 87,9 MB para 45,9 MB.
  - Adicionado `ErrorBoundary` e timeout de restauração de sessão em `cyble-native/App.tsx`.
- **Ambiente de Build Nativo Configurado:**
  - Configuração do Android SDK e instalação do OpenJDK 17 x64 em .jdk/ para suporte a compilações nativas com Gradle 9.4 e Hermes.

## v3.9.0 (26/10/2026)

### Navegação Ágil Agenda ➔ Captura com Retorno Automático, Resiliência para Celulares Antigos e Exportação de Fotos do Dia em ZIP (Fechamento do Expediente)
- **Navegação Ágil Agenda ➔ Apartamento com Retorno Automático (`components/AgendaScreen.tsx` & `app/page.tsx`):**
  - **Acesso em 1 Toque a partir da Agenda:** Clicar no cartão de agendamento abre diretamente a tela de captura daquela unidade (`bloco` e `apartamento`), eliminando a necessidade de buscar a torre e o número manualmente.
  - **Retorno Preciso à Agenda:** Adicionado rastreamento de origem (`origemCaptura: 'agenda' | 'apartamentos' | 'blocos' | 'heatmap'`). Ao concluir ou clicar em "Voltar" na captura, o operador retorna instantaneamente à Agenda, preservando a posição e o ritmo de atendimento.
- **Resiliência de Captura em Celulares Antigos / Lentos (`lib/imageProcessor.ts`, `lib/db.ts`, `lib/blurDetect.ts`, `app/CapturaScreen.tsx`):**
  - **Eliminação do Erro "Foto muito grande ou celular lento":** O Web Worker e o decodificador de imagem agora toleram fotos pesadas (15MB a 48MP) em aparelhos antigos com memória e CPU restritas, com timeout estendido de 15s para 35s (`WORKER_TIMEOUT_MS`, `IMAGE_LOAD_TIMEOUT_MS`, `BLOB_TIMEOUT_MS`).
  - **Defesa Não-Bloqueante na Nitidez:** Em caso de lentidão ou falha no cálculo Laplaciano de blur, a compressão e o salvamento da foto prosseguem graciosamente sem rejeição (`catch` defensivo em `detectBlurFallback`).
  - **Margem Segura na Câmera:** Timeout de espera em `CapturaScreen.tsx` elevado de 25s para 45s, prevenindo abortos acidentais enquanto o processador do aparelho codifica a foto.
- **Exportação de Fotos do Dia em ZIP em 1 Clique (`lib/export/zip.ts`, `components/ExportSection.tsx`, `components/views/ExportarView.tsx`):**
  - **Fechamento de Expediente Simplificado:** Nova ação em destaque "Fotos de Hoje (ZIP)" gera um único arquivo compactado contendo todas as vistorias realizadas no dia (locais do IndexedDB e sincronizadas na nuvem), organizadas em pastas por `${bloco}/${apartamento}/${categoria}_${timestamp}.jpg`.
  - **Zero Organização Manual:** O técnico encerra a jornada e baixa ou compartilha o pacote consolidado em 1 clique, sem precisar filtrar torre por torre.
- **Suíte de Testes Automatizados Ampliada:**
  - Adicionado `tests/exportZip.test.ts` validando a agregação de fotos da data, estrutura de pastas e retorno seguro. Total: **124/124 testes aprovados (100% verdes)**.
- **Service Worker & Auto-Update:**
  - Shell de cache atualizado para `vistoria-shell-v23` no `public/sw.js` e versão `3.9.0` sincronizada em `package.json` e `lib/version.ts`.

## v3.8.9 (13/10/2026)

### Gestão de Moradores Ausentes & Boletim Diário do Síndico em 1 Clique
- **Gestão de Ausentes & Impedimento de Acesso em Medidores Internos (`lib/db.ts`, `components/OcorrenciaModal.tsx`, `components/AptoCard.tsx`, `hooks/useApartamentosFilter.ts`):**
  - **Foco Operacional Real:** Como hidrômetros de água e gás ficam dentro das unidades, o maior gargalo diário é o morador não atender a campainha ou o interfone estar mudo.
  - **Registro Rápido e Categorizado:** Modal dedicado com botões táteis projetados para luvas de trabalho em campo, com 5 motivos principais (*Morador Ausente / Não Atende*, *Interfone Sem Resposta*, *Porta/Armário Trancado*, *Acesso Recusado*, *Outro*) e campo de observação livre.
  - **Acionamento da Portaria via WhatsApp:** Botão com 1 toque que formata mensagem padrão estruturada e abre a API do WhatsApp ou menu de compartilhamento para acionar o zelador/portaria imediatamente e liberar o acesso.
  - **Persistência Segura Offline-First:** Armazenamento em chave `ocorrencias` no store `config` do IndexedDB v5, sem risco de corrupção ou necessidade de quebra de schema em campo.
  - **Filtro de Repescagem Rápida:** Chip de filtro `'Ausente'` adicionado nos filtros de status da torre para localização instantânea de apartamentos não atendidos no final do expediente.
  - **Badge Visual & Auto-Resolução:** Ícone de porta âmbar em `AptoCard`; ao registrar as fotos de troca do hidrômetro, a ocorrência de ausente é resolvida automaticamente no banco.
- **Boletim Diário do Síndico em 1 Clique (`lib/boletimDiario.ts`, `components/BoletimSindicoModal.tsx`, `components/views/BlocosView.tsx`, `components/ExportSection.tsx`):**
  - **Resumo Executivo Instantâneo:** Cálculo em tempo real da produção diária (medidores trocados hoje, total acumulado, percentual geral do condomínio, status torre a torre e lista detalhada de ausentes).
  - **Texto Formatado para WhatsApp:** Formatação limpa com emojis, separadores e bullet points, com botões táteis de "Copiar Texto" e "Enviar no WhatsApp".
  - **Card Visual Gráfico PNG (1080x1350px):** Renderização via Canvas de card executivo em alta definição com tema dark glass, badge oficial, barras de progresso proporcionais com porcentagens por torre, métricas em destaque e rodapé institucional. Suporte a download direto e compartilhamento nativo (`navigator.share`).
  - **Acesso em 1 Clique na Interface:** Botão em destaque "Boletim Síndico" incorporado diretamente no painel principal de blocos (`BlocosView`) e na seção de compartilhamento do painel de exportação (`ExportSection` / `ExportarView`).
- **Suíte de Testes Automatizados:**
  - Adicionados testes em `tests/boletim.test.ts` (cálculo de dados, progresso por torre e formatação de texto WhatsApp).
  - Adicionados testes em `tests/ocorrencias.test.ts` (salvamento, atualização, normalização de blocos e remoção de ocorrências). Total: **122/122 testes aprovados (100% verdes)**.
- **Service Worker & Auto-Update:**
  - Cache shell promovido para `vistoria-shell-v22` no `public/sw.js` e versão `3.8.9` sincronizada em `lib/version.ts` e `package.json`.

## v3.8.8 (13/10/2026)

### Pipeline Single-Pass no Web Worker e Prevenção Definitiva de OOM ("Ah, não!") no Celular
- **Processamento de Foto em Passagem Única (`public/workers/imageWorker.js`):**
  - **Unificação de Redimensionamento, Marca D'água e Nitidez:** O Web Worker agora decodifica a imagem original uma única vez (`createImageBitmap`), gera miniatura de 200px para análise Laplaciana de blur/brilho, renderiza a tarja e textos da marca d'água (`bloco`, `apartamento`, `label`) diretamente no `OffscreenCanvas` secundário e converte para JPEG com a compressão configurada.
  - **Liberação Imediata de Memória RAM:** Chamada compulsória a `bitmap.close()` imediatamente após o desenho nos canvas, eliminando mais de 120MB de bitmaps descompactados simultâneos na memória do navegador.
  - **Fim da Carga na Main Thread (`app/CapturaScreen.tsx`):** Eliminada a chamada duplicada a `aplicarMarcaDagua()` no DOM principal durante o salvamento da foto, zerando alocações de `new Image()` e recodificações JPEG síncronas na UI. A thread do React permanece fluida a 60 FPS durante disparos sequenciais.
  - **Zero Retrabalho no Alerta de Foto Escura/Borrada:** Adicionado cache do blob pré-processado (`preprocessedBlob`) no estado `blurWarning`, permitindo que a confirmação "Salvar mesmo assim" grave o resultado instantaneamente sem reprocessar o arquivo original.
- **Suporte Robusto a Fallback & Tipagem (`lib/imageProcessor.ts`):**
  - Adicionada interface `WatermarkOptions` e suporte ao parâmetro `watermark` em `comprimirImagemComWorker` e `processarFotoCompleta`.
  - Fallback gracioso com import dinâmico assíncrono de `aplicarMarcaDagua` caso o navegador do operador não suporte Web Workers ou `OffscreenCanvas`.
- **Suíte de Testes Automatizados Ampliada:**
  - Adicionados testes unitários em `tests/imageProcessor.test.ts` cobrindo o fallback de compressão e a união de compressão com detecção de nitidez. Total: **115/115 testes aprovados**.
- **Service Worker & Auto-Update:**
  - Cache shell atualizado para `vistoria-shell-v21` no `public/sw.js` e versão `3.8.8` sincronizada em `lib/version.ts` e `package.json`.

## v3.8.7 (13/10/2026)

### Agenda Bidirecional Offline/Online, Redesign Retrátil com Limites e Conclusão Multi-Aparelho Sem Fotos Online
- **Agenda Bidirecional 100% Offline-First (`lib/db.ts` & `components/AgendaScreen.tsx`):**
  - **Persistência Completa no IndexedDB:** Todos os agendamentos carregados da nuvem são gravados e sincronizados no IndexedDB local (`salvarAgendamentosRemotos`), garantindo acesso total offline em subsolos e poços sem conectividade.
  - **Sincronização de Pendências Criadas Offline:** Agendamentos criados, editados, concluídos ou excluídos offline recebem flag `synced: false` ou fila de deleção remota (`agendamentosDeletadosQueue`) e são automaticamente reconciliados com o Neon PostgreSQL (`/api/agendamentos`) ao reconectar.
  - **Listener Automático de Reconexão:** Ao restabelecer a conexão com a internet (`window.ononline`), a agenda sincroniza em segundo plano e notifica o usuário via toast discreto.
- **Redesign da Agenda — Acordeão Retrátil & Limites Ajustáveis de Exibição (`components/AgendaScreen.tsx` & `lib/settings.ts`):**
  - **Seções em Acordeão com Framer Motion:** Grupos (*Atrasados*, *Hoje*, *Futuros*, *Concluídos*) agora possuem cabeçalhos colapsáveis com indicador animado (`CaretRight`), títulos com cores semânticas e badges de contagem de itens.
  - **Estado Padrão Otimizado:** *Atrasados* e *Hoje* iniciam expandidos por padrão; *Futuros* e *Concluídos* iniciam recolhidos para economizar espaço de tela em celulares.
  - **Controle Global de Expansão:** Botão de ação rápida no topo para "Expandir todos" / "Recolher todos".
  - **Seletor de Limite de Visualização:** Seletor rápido de densidade (*5 | 10 | Todos*) salvo nas preferências locais (`getLimiteAgenda` / `setLimiteAgenda`), com botão tátil *"Ver mais (+X)"* e *"Ver menos"* em cada grupo.
- **Status de Conclusão Multi-Aparelho Sem Fotos Online (`lib/db.ts` & `hooks/useVistoriaState.ts`):**
  - **Mesclagem Não-Destrutiva por União de Conjuntos:** `carregarConcluidos()` corrigido para mesclar a lista do servidor Neon com a lista local por união (`Set`), evitando que um celular sobrescreva ou apague apartamentos concluídos registrados por outros técnicos.
  - **Tombstones de Desmarcação:** Apartamentos desmarcados localmente são gravados com timestamp em `config.desmarcados` para prevenir que caches remotos ressuscitem itens desmarcados intencionalmente.
  - **Integração no Painel em Tempo Real:** `useVistoriaState` agora consome periodicamente os concluídos remotos (`/api/concluidos`) e a resposta estruturada de `/api/agendamentos`, marcando apartamentos como concluídos no dashboard e nos cards mesmo sem nenhuma foto hospedada na nuvem.
  - **Auto-Conclusão com Fotos Locais Baixadas:** Ao salvar fotos obrigatórias (`cyble_antes` e `cyble_depois`) no IndexedDB do aparelho, o apartamento é registrado automaticamente na tabela de concluídos e propagado para a nuvem.
- **Service Worker & Testes Automatizados:**
  - Cache shell promovido para `vistoria-shell-v20` e versão 3.8.7 registrada em `lib/version.ts` e `package.json`.
  - Novos testes unitários criados para a agenda offline-first e limites de exibição (`tests/agendaSync.test.ts` e `tests/settings.test.ts`). Total de testes: **113/113 aprovados**.

## v3.8.6 (08/10/2026)

### Limpeza de Código Morto, Blindagem de Segurança OWASP e Clean Code
- **Remoção de Código Morto & Dependências Fantasmas:**
  - Excluído o arquivo obsoleto `lib/autoBackup.ts` (122 linhas), integralmente substituído por `lib/backup.ts` e `hooks/useAppLifecycle.ts`.
  - Desinstalada a dependência `@neondatabase/serverless` do `package.json` (o projeto utiliza `postgres` nativo com pooling via `lib/sql.ts`).
  - Removidos exports e funções órfãs: `parseImportJSON` em `lib/export/json.ts`, `detectBlurComWorker` em `lib/imageProcessor.ts`.
- **Blindagem de Segurança e Correções OWASP:**
  - **Prevenção de Information Leakage (OWASP A04/A09):** Sanitizadas as respostas de erro nas rotas `/api/backup` e `/api/share-report`, evitando o vazamento de exceções e caminhos internos do servidor.
  - **Eliminação de PIN em Query String (`/api/status`):** O endpoint `GET /api/status` agora exige autenticação estritamente via header seguro `x-app-pin`, eliminando a passagem de credenciais em parâmetros de URL (`?pin=...`).
  - **Suporte Dual-Role Real (Admin vs. Viewer) em `/api/status`:** `POST /api/status` agora permite autenticação com `VIEWER_PIN` para verificação de credenciais no `PinGate`, restringindo apenas operações de mutação de dados para `ADMIN_PIN`.
  - **Centralização de Client ID OAuth:** Atualizadas as rotas `/api/onedrive-callback`, `/api/upload` e `lib/onedrive.ts` para ler prioritariamente de `process.env.ONEDRIVE_CLIENT_ID` / `NEXT_PUBLIC_ONEDRIVE_CLIENT_ID`.
  - **Desafogamento do Event Loop (`lib/rateLimit.ts`):** Adicionado `.unref()` no temporizador de limpeza do rate limiter para evitar reter o runtime Node.js.
- **Clean Code & Performance na Captura de Câmera (`app/CapturaScreen.tsx`):**
  - Unificação de importações estáticas para `aplicarMarcaDagua` e `atualizarGpsFoto`, eliminando `await import('@/lib/db')` repetidos a cada disparo de foto.
- **Ampliação da Suíte de Testes Automatizados:**
  - Criados 25 novos testes unitários cobrindo autenticação com `timingSafeEqual` (`tests/auth.test.ts`), sanitização e validação contra SQL injection/XSS (`tests/validation.test.ts`) e rate limiting (`tests/rateLimit.test.ts`). Total de testes: **108/108 aprovados**.
- **Atualização do Service Worker:**
  - Cache shell promovido para `vistoria-shell-v19` e versão sincronizada para `3.8.6`.

## v3.8.5 (03/10/2026)

### Prevenção de Renderer Crash ("Ah, não!"), Service Worker Network-First e Desafogamento de Boot
- **Service Worker Network-First para Navegação (`public/sw.js` - `vistoria-shell-v18`):**
  - O Service Worker agora utiliza estratégia *Network-First* para requisições de navegação quando conectado, impedindo que telas com falhas anteriores ou caches antigos fiquem aprisionados em loop no celular do usuário.
  - O fallback offline (`CACHE_SHELL`) continua 100% preservado para áreas sem conectividade.
- **Eliminação de DataError em Consultas IndexedDB (`lib/db.ts`):**
  - Removido o uso de `IDBKeyRange.only(false)` que gerava `DataError: The parameter is not a valid key` no motor V8/Chromium (já que valores booleanos não são chaves indexáveis válidas no padrão W3C).
  - Consulta de fotos pendentes estabilizada com cursores limpos e sem lançar exceções.
- **Desafogamento de Inicialização e Cálculo em $O(1)$ (`hooks/useVistoriaState.ts`):**
  - `refreshStatus()` agora calcula o total de pendências diretamente a partir da agregação de `newStatus`, eliminando a varredura redundante de banco imediatamente após o cálculo do condomínio.
  - Desacoplamento da sincronização em background: `useAppLifecycle` e `syncQueue` agora aguardam a estabilização completa da interface (4s) antes de iniciar uploads automáticos pesados.
- **Proteção de Memória de Miniaturas Recentes (`components/FotosRecentes.tsx`):**
  - Exibição de fotos recentes limitada a 6 miniaturas leves com proteção de tamanho de Blob para evitar pressão súbita no pipeline gráfico (GPU/RAM) de navegadores móveis.

## v3.8.4 (03/10/2026)

### Correção Crítica de Memória RAM (OOM Crash Fix) & Fila de Sincronização em Lote
- **Atualização do IndexedDB para v5 com Índices (`lib/db.ts`):**
  - Criação de índices dedicados na store `fotos`: `by-timestamp`, `by-synced`, `by-bloco-apto`, `by-categoria`.
  - `ultimasFotos(10)` otimizada para carregar apenas os últimos 10 registros em O(1) com cursor reverso, eliminando a varredura completa da tabela e o carregamento de centenas de Blobs na memória.
  - `fotosPendentesCount()` otimizada com `openKeyCursor` no índice `by-synced` sem deserializar objetos pesados.
- **Fila de Sincronização Ultraleve Sem Retenção de Blobs (`lib/syncQueue.ts`):**
  - `SyncQueueItem` e `loadQueue()` refatorados para armazenar apenas metadados leves em RAM.
  - `uploadOne()` carrega o `Blob` sob demanda do IndexedDB via `obterFotoPorId(id)` no instante do envio e o descarta imediatamente após a transmissão.
- **Eliminação de Memory Leaks de Blob URLs (`app/CapturaScreen.tsx` & `components/FotosRecentes.tsx`):**
  - Substituição de alocações soltas e `useMemo` não descartáveis por gerenciamento estrito de ciclo de vida com `useState` + `useEffect` e liberação obrigatória via `URL.revokeObjectURL`.
  - Extinção do colapso de memória móvel ("A página precisou ser recarregada").
- **Elevação do Rate Limit de Uploads (`lib/rateLimit.ts` & `app/api/upload/route.ts`):**
  - Limite de uploads aumentado de 30 para 180 requisições/minuto (3 fotos/segundo), suportando vistorias de alta velocidade em campo.
  - Autenticação de administrador verificada antes do consumo de cota por IP, e tratamento de cabeçalho `Retry-After` (HTTP 429) no `item.lastError`.
- **SyncBanner Fidedigno de 3 Estados (`components/SyncBanner.tsx`, `ApartamentosView.tsx` & `app/page.tsx`):**
  - O banner agora reflete o estado real `isSyncing` da fila, eliminando a falsa indicação permanente de "Sincronizando...".
  - Novo estado quando online e ocioso: "Fotos salvas no aparelho • Toque para enviar" com botão direto "Enviar".
- **Auto-Sync Confiável na Inicialização (`hooks/useAppLifecycle.ts` & `lib/syncQueue.ts`):**
  - Disparo automático de sincronização assim que o app confirma conectividade na abertura.

## v3.8.3 (24/09/2026)

### Correção de Status de Apartamentos em Andamento vs. Concluídos (Online & Local)
- **Granularidade de Fotos Online (`hooks/useVistoriaState.ts`)**:
  - Criado `fotosOnlineDetalhadoMap` mapeando explicitamente se cada apartamento possui `temAntes`, `temDepois`, `temDoc` e `count` a partir dos metadados remotos (`foto_index`: 0=antes, 1=depois, 2=doc).
  - Eliminada a sobrescrita cega em `statusMerged` que forçava `isConcluido: true` e `cybleDepoisFeito: true` para qualquer foto na nuvem.
  - O cálculo de `progressoMap` agora valida a completude real (Antes E Depois, ou 3 categorias, ou concluído auditado/agenda) antes de somar em `completos++`, direcionando apartamentos com fotos parciais para `emAndamento++`.
- **Filtro de Apartamentos & Roteamento (`hooks/useApartamentosFilter.ts` & `app/page.tsx`)**:
  - Conectado `statusMergedMap` consolidado ao `useApartamentosFilter`, garantindo que filtros de status (`em_andamento`) e busca reflitam com fidelidade o progresso remoto e local.
- **Estatísticas do Painel (`components/Dashboard.tsx` & `components/views/BlocosView.tsx`)**:
  - `aptosCompletos` e `aptosAndamento` corrigidos para não absorver indiscriminadamente todos os apartamentos com foto online, preservando a contagem visual de apartamentos em andamento.
  - Passagem de `statusMerged` para o componente `Dashboard` em `BlocosView.tsx`.
- **Consolidação em Relatórios (`lib/db.ts`)**:
  - `carregarTodosConcluidosConsolidados` agora exige Fotos de Antes E Depois (ou as 3 categorias) para fotos online, evitando falsos positivos de conclusão nas exportações.
- **Segurança & CSP OneDrive (`next.config.mjs` & `app/api/upload/route.ts`)**:
  - Liberados os domínios do Microsoft OneDrive (`onedrive.live.com`, `*.live.com`, `*.1drv.ms`, `*.sharepoint.com`, `*.microsoft.com`, `graph.microsoft.com`) nas diretivas `img-src` e `connect-src` do Content Security Policy, eliminando o erro de bloqueio de imagens no upload.
  - O retorno de `uploadToOneDrive` agora prioriza a URL direta de download `@microsoft.graph.downloadUrl` quando disponível.
- **PWA Icons & Manifest (`public/manifest.json`, `app/layout.tsx` & `scripts/generate-icons.js`)**:
  - Gerados e configurados ícones PNG dedicados (`icon-192.png`, `icon-512.png` com `"purpose": "any maskable"` e `apple-touch-icon.png`), habilitando a instalação completa e geração do WebAPK no Android e iOS.
- **Privacidade em Relatórios Temporários (`app/api/share-report/route.ts` & `lib/export/html.ts`)**:
  - Adicionado cabeçalho HTTP `X-Robots-Tag: noindex, nofollow` e tag meta `<meta name="robots" content="noindex, nofollow" />` nos laudos HTML gerados.
- **Clean Code & Sentry (`instrumentation.ts` & `package.json`)**:
  - Implementada a API moderna `instrumentation.ts` do Next.js 14+ para inicialização limpa do Sentry sem warnings de servidor/edge.
  - Removida dependência residual `"claude": "^0.1.1"` do `package.json`.

## v3.8.2 (22/09/2026)

### Resiliência de Upload no OneDrive, Validação por 3 Categorias e Agendamentos Concluídos
- **Criação Automática de Pastas no OneDrive (`app/api/upload/route.ts`)**:
  - Implementada a função recursiva `ensureFolderExists` para provisionar toda a cadeia de diretórios (`Vistoria-Cyble/Torre X/Apto Y`) via Microsoft Graph API antes do envio do arquivo, resolvendo falhas de upload `404 itemNotFound` e conflitos `409`.
  - No modo híbrido (`'ambos'`), caso o OneDrive reporte erro ou token expirado, o upload no Vercel Blob é preservado com status de sucesso e alerta informativo no payload.
- **Validação de Apartamento Concluído por 3 Categorias (`lib/db.ts`)**:
  - A lógica de `statusDeTodosApartamentos` e `carregarTodosConcluidosConsolidados` agora valida automaticamente apartamentos que contêm as 3 categorias completas de fotos (`cyble_antes`, `cyble_depois` e `documento`), sem depender exclusivamente de marcação manual.
- **Consolidação de Agendamentos Concluídos (`lib/db.ts` & `hooks/useVistoriaState.ts`)**:
  - Apartamentos com vistoria marcada como concluída na agenda (`concluido === true`) agora alimentam diretamente o cálculo de progresso geral e a lista consolidada de vistorias concluídas (elevando o total auditado para 811 apartamentos).
  - Hook `useVistoriaState` atualizado para carregar os agendamentos remotos e expor `refreshAgendamentos` e `agendamentosConcluidos`.
- **Modularização de Alta Performance de `app/page.tsx`**:
  - `app/page.tsx` reduzido e refatorado para operar como um roteador declarativo leve.
  - Criado `components/views/BlocosView.tsx` encapsulando o dashboard, busca global, grid de blocos, fotos recentes e links inferiores.
  - Criados `components/views/HeatmapView.tsx` e `components/views/ComparativoView.tsx` para exibição modular e isolada.
  - Criado `hooks/usePullToRefresh.ts` para isolar gestos táteis e controle de atualização.
  - Adicionado `Troca-cyble/11 - Guia de Uso do AI-Memory.md` documentando o subsistema de memória persistente local.

## v3.8.1 (04/09/2026)

### Padronização de Nome dos Arquivos de Fotos no Download
- **`lib/utils.ts` (`formatarNomeFotoDownload`)** — Criada função para formatar os nomes de arquivos salvos/baixados no padrão legível `Torre_A_Apto_101_Cyble_Antes.jpg`, `Torre_A_Apto_101_Cyble_Depois.jpg` e `Torre_A_Apto_101_Documento.jpg`.
  - Normaliza torres com espaços (`Torre A` -> `Torre_A`).
  - Normaliza apartamentos adicionando prefixo `Apto_` e limpando zeros à esquerda (`0101` -> `Apto_101`).
  - Normaliza categorias (`cyble_antes` -> `Cyble_Antes`, `cyble_depois` -> `Cyble_Depois`, `documento` -> `Documento`).
- **`app/CapturaScreen.tsx`** — Atualizado o auto-download de fotos (`salvarDireto` e `handleEditorSalvar`) e o download manual (`handleDownload` e `handleCompartilhar`) para usar `formatarNomeFotoDownload`.
- **Prevenção de Nomes Genéricos em Celulares (`dispararDownloadBlob`)** — Introduzido atraso controlado na revogação do `ObjectURL` (`setTimeout(() => URL.revokeObjectURL(url), 1500)`) garantindo que navegadores móveis (Android Chrome e iOS Safari) não descartem o nome do arquivo antes do início do download.
- **Testes Unitários (`tests/utils.test.ts`)** — Adicionada cobertura de testes para a nova função com 100% de aprovação.

## v3.8.0 (03/09/2026)

### Pacote de 8 Melhorias (Design, UX, Câmera e Engenharia)
- **1.2. Barras de Progresso Tricolores nas Torres (`BlocosGrid.tsx` & `useVistoriaState.ts`):**
  - Barra de progresso segmentada tricolor nos cards de torres: Verde (`bg-success`) para concluídos, Amarelo (`bg-warn`) para em andamento (1 foto) e Cinza Escuro (`bg-base-overlay`) para pendentes.
  - Micro-chips de status detalhados com contagem em tempo real (`X ok`, `Y andamento`, `Z pendentes`).
- **1.3. Visual Dark Glass & Badges Monoespelhados (`globals.css`, `AptoCard.tsx`, Modais):**
  - Numeração dos apartamentos com pill badge `Geist Mono` e borda sutil `border-white/[0.08]`.
  - Utilitários `.glass-card` e `.glass-modal` aplicados aos modais com `backdrop-blur-md` e bordas translúcidas refinadas.
  - Alvos de clique ampliados para 32x32px (`w-8 h-8`) para ergonomia de polegar com luvas em campo.
- **1.4. Transições Espaciais Suaves com Framer Motion (`page.tsx`):**
  - Animação de entrada e chaveamento entre torres e apartamentos com `spring` calibrado e deslizamento suave sem solavancos.
- **2.1. Indicador Visual de Nuvem/Offline no Card do Apartamento (`AptoCard.tsx` & `db.ts`):**
  - Adicionado cálculo de `qtdPendentes` e `qtdSynced` em `statusDeTodosApartamentos()`.
  - Ícone `CloudCheck` verde para apartamentos com fotos 100% sincronizadas na nuvem e `CloudArrowUp` âmbar pulsante para vistorias salvas localmente aguardando conexão.
- **3.1. Retículo Central Guia para Enquadramento do Hidrômetro (`CapturaScreen.tsx`):**
  - Botão de mira no cabeçalho com ícone `Crosshair` para abrir guia esquemático de enquadramento (mostrador circular, encaixe retangular do módulo Cyble e dicas de ângulo/distância).
  - Câmera ao vivo in-app com retículo sobreposto ao visor em tempo real, disparo tátil e controle de lanterna (`torch`) para caixas escuras.
- **3.3. Alerta Anti-Erro de Foto Duplicada (`CapturaScreen.tsx` & `imageProcessor.ts`):**
  - Ao capturar `cyble_depois`, o app calcula similaridade visual contra a foto de `cyble_antes`. Se similaridade $\ge 92\%$, exibe diálogo de alerta ("Refazer foto" ou "Salvar mesmo assim") com vibração pesada.
- **4.1. Unificação Completa na Fila com Retry (`syncQueue.ts` & `page.tsx`):**
  - Todos os gatilhos de sincronização e reconexão delegam exclusivamente para `syncQueue.syncAll()`, com auto-retry exponencial e canal unificado de telemetria.
- **4.2. Otimização de Web Worker para Compressão e Processamento Assíncrono (`imageProcessor.ts` & `imageWorker.js`):**
  - Processamento assíncrono de compressão e nitidez/brilho laplaciano em Web Worker com OffscreenCanvas fora da thread da UI, com fallback para a thread principal e timeout de segurança.

## v3.7.4 (02/09/2026)

### Sincronização e Controle de Limpeza de Concluídos
- **`app/api/concluidos/route.ts`** — Adicionado método `DELETE` para limpeza remota definitiva no Neon e suporte à exclusão atômica quando o cliente envia lista vazia no `POST`.
- **`lib/db.ts` (`desmarcarConcluidoLocal`)** — Nova função que remove imediatamente o apartamento de `concluidos` no IndexedDB local, exclui suas fotos locais e envia a lista atualizada para a API, impedindo que o apartamento desmarcado ressuscite na tela.
- **`lib/db.ts` (`carregarConcluidos`)** — Ajustada a sincronização para respeitar remoções e desmarcações locais, evitando ressuscitar apartamentos excluídos através de união cega de sets.
- **`lib/db.ts` (`limparConcluidos`)** — A limpeza agora apaga simultaneamente o IndexedDB local e a tabela remota `concluidos` no Neon via `DELETE /api/concluidos`.
- **`app/page.tsx` (`handleDesmarcarExecutar`)** — Desmarcação de apartamentos agora limpa os dados locais e remotos instantaneamente.

## v3.7.3 (02/09/2026)

### Backup de Prédio Completo (Agenda + Concluídos + Estrutura) & Exportação
- **`lib/db.ts` (`carregarTodosConcluidosConsolidados`)** — Criada função que unifica os apartamentos concluídos manualmente e os concluídos através do registro de fotos (`cyble_antes` + `cyble_depois`), corrigindo a omissão de apartamentos no arquivo `.txt` de exportação.
- **`lib/db.ts` (`exportarConcluidosTxt` & `importarConcluidosTxt`)** — O `.txt` de concluídos agora exporta 100% dos apartamentos vistoriados; o importador foi flexibilizado com regex tolerante a múltiplos formatos de campo (`Torre A-APTO0101`, `Bloco B 101`, etc.).
- **`app/api/building-config/route.ts`** — API na nuvem atualizada para persistir o pacote completo de vistorias (`lista`, `concluidos`, `agendamentos`, `notas`, `comentarios`) em formato JSONB seguro.
- **`app/configuracoes/ConfiguracoesClient.tsx`** — As ações de "Salvar" e "Carregar" em Prédio agora enviam e restauram a grade de torres, os apartamentos concluídos e toda a pauta de agendamentos entre celulares diferentes.
- **`app/SetupScreen.tsx`** — Ao importar um condomínio da nuvem no primeiro acesso, o novo smartphone importa e restaura automaticamente todos os concluídos e agendamentos existentes.
- **`lib/db.ts` (`exportarConfigXLSX` & `importarConfigXLSX`)** — A exportação em planilha Excel agora gera 3 abas dedicadas (`Apartamentos`, `Concluidos`, `Agenda`) com suporte a importação completa multissheet.
- **`lib/db.ts` (`exportarConfigCSV` & `importarConfigCSV`)** — Exportação e importação em CSV atualizadas com suporte a seções estruturadas (`# CONFIGURACAO_TORRES`, `# CONCLUIDOS`, `# AGENDAMENTOS`).

## v3.7.2 (02/09/2026)

### Storage Híbrido & Provedores de Nuvem Configuráveis
- **`lib/settings.ts`** — Adicionado o tipo `ProvedorNuvem` (`'ambos' | 'blob' | 'onedrive' | 'desativado'`), valor default `'ambos'` e helpers `getProvedorNuvem()` / `setProvedorNuvem()`.
- **`app/api/upload/route.ts`** — Suporte a múltiplos provedores de nuvem controlados pelo cliente via `provedor_nuvem`:
  - **Ambos:** Gravação paralela no Vercel Blob (para visualização pública na Galeria Web e relatórios sem autenticação) e no Microsoft OneDrive (cópia corporativa em pastas organizadas).
  - **Blob:** Upload exclusivo para o Vercel Blob via `BLOB_READ_WRITE_TOKEN`.
  - **OneDrive:** Upload exclusivo para a conta corporativa Microsoft via Graph API.
  - **Desativado:** Resposta imediata de sucesso local sem tráfego de rede na nuvem.
- **`lib/syncQueue.ts`** — A fila de upload agora respeita tanto o modo `salvarEm` quanto o `provedorNuvem`. Se o upload na nuvem estiver desativado ou o usuário configurou apenas dispositivo, a foto é concluída localmente sem travar a sincronização.
- **`app/configuracoes/ConfiguracoesClient.tsx`** — Nova opção de seleção rápida **"Destino da nuvem"** (`Ambos`, `Blob`, `OneDrive`, `Off`) e painel descritivo do status dos provedores, mantendo o controle independente de salvamento no dispositivo.

## v3.7.1 (02/09/2026)

### Integridade de Dados & Sincronização
- **`app/api/upload/route.ts`** — Corrigida inserção de metadados no Neon para suportar múltiplas fotos (`cyble_antes`, `cyble_depois`, `documento`) no mesmo dia sem descarte silencioso; cálculo dinâmico de `foto_index` (0, 1, 2) e verificação de duplicidade por `foto_url`.
- **`app/api/concluidos/route.ts`** — Removido o destrutivo `DELETE FROM concluidos` global. Substituído por upsert atômico `INSERT ... ON CONFLICT (bloco) DO UPDATE SET apartamentos = EXCLUDED.apartamentos` prevenindo perda de dados em sincronização simultânea.
- **`lib/db.ts`** — Incluídas as object stores `notas`, `comentarios` e `agendamentos` nas rotinas de `backupDados()` e `restaurarDados()` (versão 4 do payload), impedindo a perda definitiva de anotações e pautas locais.
- **`app/api/status/route.ts`** — Conexão unificada via `getSql()` de `lib/sql.ts`; salvamento de conclusão direcionado para a tabela `concluidos` em vez de criar fotos sintéticas com URL `'concluido'`.

### Relatórios & Exportações
- **`lib/export/html.ts`** — Corrigida a compatibilidade de string de status (`Concluido` sem acento vs `Concluído` com acento). O relatório HTML agora exibe com precisão a contagem de concluídos, a barra de progresso percentual e os badges verdes.
- **`lib/export/csv.ts`** — Corrigido o cálculo do resumo do CSV para evitar números negativos em `pendentes` e adicionar a coluna de apartamentos em andamento.
- **`lib/export/zip.ts`** — Filtro de URLs não-HTTP para evitar erros com fotos sintéticas e inferência automática de categoria (`antes`, `depois`, `documento`).
- **`app/galeria/GaleriaClient.tsx`** — Filtro client-side para descartar entradas não-HTTP na renderização da galeria.

### Usabilidade, Câmera & Performance
- **`lib/googleCalendar.ts`** — Corrigido cálculo de término de agendamento para duração padrão de 30 minutos (eliminando eventos com duração 0 min no Google Calendar e arquivos `.ics`).
- **`components/ImportarFotosModal.tsx`** — Regex de pastas atualizada para tolerar sufixos e formatos de campo (`148F NINGUEM`, `202B VAZIO`, `Torre F 148`).
- **`app/CapturaScreen.tsx`** — Adicionado download para galeria local em `salvarDireto()` quando `salvarEm` estiver configurado como `'dispositivo'` ou `'ambos'`.
- **`lib/db.ts`** — Reativada a compressão com Web Worker (`comprimirImagemComWorker`).
- **`hooks/useAppLifecycle.ts`** — Eliminado timer redundante de auto-backup concorrente.
- **`app/page.tsx`** — Removido caractere `$` que vazava na interface ao lado do status de conexão.
- **`components/ContextMenu.tsx` & `components/AptoCard.tsx`** — Ajustadas ordens e dependências de hooks (`useCallback`).

## v3.7.0 (28/08/2026)

### Modularização Arquitetural de `app/page.tsx`
- **`hooks/useVistoriaState.ts`** — Hook centralizador do estado do IndexedDB, status dos apartamentos, fotos online e mapas O(1)
- **`hooks/useApartamentosFilter.ts`** — Hook para gerenciamento de filtros, ordenação, busca e paginação de torres
- **`hooks/useAppLifecycle.ts`** — Hook para timeout de inatividade, auto-backup, checagem de versão e alertas de storage
- **`components/views/ApartamentosView.tsx`** — View dedicada de listagem de apartamentos com rolagem virtualizada
- **`components/views/ExportarView.tsx`** — View isolada de exportação multiformato e relatórios
- **`components/Dashboard.tsx`** — Painel Hero isolado de métricas e filtros por período
- **`components/SyncBanner.tsx`** — Banner flutuante de sincronização/offline
- **`components/EstatisticasPeriodo.tsx` & `components/EstatisticasPorTorre.tsx`** — Componentes visuais de estatísticas
- **`app/page.tsx`** — Redução de ~2.412 linhas para 647 linhas limpas focadas em roteamento e modais
- **Performance:** Redução do bundle First Load JS em ~8 kB

## v3.6.0 (25/08/2026)

### Sincronização Unificada
- **`lib/syncQueue.ts`** — Pipeline de sincronização 100% centralizado e unificado
  - Suporte a concorrência configurável (lotes de 3 uploads simultâneos via `SYNC_CONCURRENCY`)
  - Gestão de ciclo de vida com callbacks (`onStart`, `onProgress`, `onSuccess`, `onError`, `onDone`)
  - Integração nativa com `logAudit` (`sync_started`, `sync_completed`, `sync_failed`)
  - Notificações in-app e push automáticas
  - Mutex com watchdog de segurança contra deadlocks
- **`app/page.tsx`** — Remoção da lógica de upload duplicada, delegando integralmente para `syncQueue.syncAll()`

### Processamento e Compressão em Web Worker
- **`public/workers/imageWorker.js`** — Web Worker para processamento paralelo de imagens
  - Autocorreção nativa de orientação EXIF com `createImageBitmap`
  - Redimensionamento e compressão JPEG com `OffscreenCanvas` em thread secundária
  - Análise laplaciana de nitidez e brilho médio para `detectBlur` em background
- **`lib/imageProcessor.ts`** — Gerenciador de ciclo de vida do worker com fallback automático
- **`app/CapturaScreen.tsx`** — Integração com `processarFotoCompleta()` mantendo a UI em 60 FPS contínuos durante disparos rápidos

## v3.5.1 (06/08/2026)

### Compartilhamento de Agenda
- **`components/ShareAgendaModal.tsx`** — Modal de compartilhamento da agenda
  - Filtro por período: Hoje, Semana, 7/15/30 dias, Todos
  - Preview formatado com atrasados, pendentes e concluídos
  - Copiar para área de transferência (clipboard)
  - Compartilhar via Web Share API (WhatsApp, email, etc.)
- **`components/AgendaScreen.tsx`** — Botão de compartilhar no header

### Exportação PDF da Agenda
- **`lib/export/agendaPdf.ts`** — Nova função `exportarAgendaPDF()`
  - Tabela formatada com seções: Atrasados, Pendentes, Concluídos
  - Header com título, data de geração e resumo
  - Cores por seção (vermelho, laranja, verde)
  - Compartilhamento via Web Share API

### Busca na Agenda
- **`components/AgendaScreen.tsx`** — Campo de busca
  - Filtra por torre, apartamento ou observação
  - Botão X para limpar busca
  - Busca em tempo real

### Google Calendar
- **`lib/googleCalendar.ts`** — Integração com Google Calendar
  - `gerarUrlGoogleCalendar()` — gera link direto para adicionar evento
  - `abrirGoogleCalendar()` — abre em nova aba
  - `gerarICS()` — gera arquivo .ics para importação em lote
  - `compartilharICS()` — compartilha .ics via Web Share API
  - `downloadICS()` — faz download do arquivo .ics
- **`components/AgendaScreen.tsx`** — Botões de Google Calendar
  - Botão Google Calendar no header (exporta .ics)
  - Botão Google Calendar em cada agendamento (abre link direto)

### Notificações de Lembrete
- **`lib/notificationsPush.ts`** — Novas funções
  - `notifyLembreteAgendamento()` — notifica sobre agendamento específico
  - `verificarLembretes()` — verifica agendamentos do dia e envia lembretes
- **`components/AgendaScreen.tsx`** — Verificação automática ao abrir agenda

### Verificação de Duplicata
- **`components/NovoAgendamentoModal.tsx`** — Alerta de agendamento duplicado
  - Verifica automaticamente se apartamento já tem agendamento para a data
  - Aviso visual com ícone de warning quando detecta duplicata
  - Botão muda para "Agendar Mesmo Assim" (cor warning)
  - Permite salvar mesmo com duplicata (caso o usuário queira)

### Toggle Sincronização
- **`ConfiguracoesClient.tsx`** — Toggle "Sincronização automática"
  - Liga/desliga envio de fotos para a nuvem
  - Mostra quantidade de fotos pendentes quando desligado
  - Aviso amarelo com instrução para ativar sincronização

## v3.5.0 (02/08/2026)

### Google Drive Backup
- **`lib/googleDrive.ts`** — Integração completa com Google Drive API
  - `initGoogleDrive()` — inicializa gapi + OAuth2 token client
  - `requestGoogleDriveAccess()` — solicita acesso ao Drive via popup
  - `backupToGoogleDrive(blob, fileName)` — upload de backup JSON
  - `listGoogleDriveBackups()` — lista backups existentes no Drive
  - Client ID real configurado, descoberta automática de API
- **`ConfiguracoesClient.tsx`** — Seção "Google Drive" no painel de configurações
  - Botão "Conectar ao Google Drive" com OAuth flow
  - Indicador de conexão (bolinha verde)
  - Botão "Backup no Google Drive" — envia backup completo
  - Botão "Listar backups no Drive" — mostra quantidade de backups

### Melhorias de Qualidade
- **`lib/db.ts`** — Qualidade máxima aumentada: `QUALIDADE_MAP['100']` de `0.95` para `1.0`
- **`lib/db.ts`** — Resolução máxima: `MAX_IMAGE_WIDTH_FULL=4096` (qualidade 100 usa 4096px)

### Offline & Sync
- **`components/AgendaScreen.tsx`** — Merge de dados offline: preserva agendamentos locais ao sincronizar com servidor

### PWA
- **`app/page.tsx`** — Atualização SW: soft refresh em vez de reload completo (sem perda de estado)

### Segurança
- **`ConfiguracoesClient.tsx`** — Danger Zone: botões destrutivos protegidos com PIN admin + dupla confirmação

### Documentação
- **`AGENTS.md`** — Regras de sincronização Obsidian/README obrigatórias
- **`00-Visão Geral.md`** — Google Drive Backup adicionado às funcionalidades
- **`10-Changelog.md`** — Esta entrada
- **`09-Roadmap.md`** — Google Drive marcado como concluído
- **`README.md`** — Seção Google Drive adicionada

## v3.4.1 (31/07/2026)

### Keyboard Shortcuts
- **`hooks/useKeyboardShortcuts.ts`** — hook genérico + `buildMainShortcuts()` helper
- **`app/page.tsx`** — Atalhos integrados:
  - `/` — foca na busca global
  - `Escape` — navega para trás (captura→apartamentos→blocos)
  - `1-8` — troca de torre (quando na tela de blocos)

### Virtualização
- **`@tanstack/react-virtual`** — lista de apartamentos virtualizada
  - Container com scroll, maxHeight viewport-based
  - Virtualizer com 64px estimated size, 5 overscan
  - Melhora performance com listas grandes (~160 aptos)

### Bug Fixes
- **`lib/blurDetect.ts`** — 5s timeout no `loadImage()` para evitar travamento no mobile
- **`lib/db.ts`** — `loadImageFromBlob()` com 5s timeout + `OffscreenCanvas` fallback no `comprimirImagem()`
- **`app/CapturaScreen.tsx`** — Input reset (`type="file"`) para re-abrir galeria; `handleBlurOverride` com try/catch
- **`app/page.tsx`** — `fetch('/api/fotos')` condicionado ao PIN (evita erro 401)
- **`hooks/useRealTimeStatus.ts`** — Skip fetch se não houver PIN configurado
- **Scroll-to-top** — `scrollTo({ top: 0 })` ao trocar de view
- **Agenda filter** — Filtro de agendamentos corrigido para mostrar apenas aptos com fotos reais
- **Photo error handling** — try/catch em `handlePhotoChange` com toast de erro

### Comment Fix
- **`app/page.tsx`** — `<CommentsModal>` adicionado na view `'apartamentos'` com `adminMode`

## v3.4.0 (31/07/2026)

### Novos Componentes
- **`components/StatusScreen.tsx`** — Tela de status do sistema
  - API latency measurement, storage estimate, sync stats
  - Tower progress bars + overall progress
  - Acessível via Configuracoes > Sobre > "Ver Status"
- **`app/global-error.tsx`** — Global error boundary com tema hardcoded
  - Retry button + reload page
  - HTML inline (não depende de React/Tailwind)
- **`hooks/useKeyboardShortcuts.ts`** — Atalhos de teclado genéricos
  - `useKeyboardShortcut(keys, handler)` — hook reutilizável
  - `buildMainShortcuts()` — `/` busca, `Escape` voltar, `1-8` trocar torre
- **`components/CommentsModal.tsx`** — Modal de comentários por apartamento
  - CRUD: adicionar, listar, excluir (com ConfirmDialog)
  - Admin mode: exclusão habilitada

### Melhorias UI
- **`components/ConfirmDialog.tsx`** — `danger`/`warning` variants, `onConfirm`/`onCancel`
- **`components/AgendaScreen.tsx`** — ConfirmDialog + toast no delete
- **`components/CommentsModal.tsx`** — ConfirmDialog + toast no add/delete
- **`components/AptoCard.tsx`** — Toast ao favoritar
- **`app/galeria/GaleriaClient.tsx`** — Shimmer animation no skeleton cards

### SEO
- **`app/layout.tsx`** — OpenGraph + Twitter meta tags, robots (noindex/nofollow)
- **`public/robots.txt`** — Criado (User-agent: * Disallow: /)
- **`public/manifest.json`** — orientation, categories, lang, dir adicionados

### Infraestrutura
- **`lib/version.ts`** — `APP_VERSION = '3.4.1'`
- **`public/sw.js`** — Cache `vistoria-shell-v6`, version 3.4.1
- **`package.json`** — `@tanstack/react-virtual` instalado (disponível para uso futuro)
- **`app/api/version/route.ts`** — Endpoint GET para SW auto-update

---

## v3.3.0 (25/07/2026)

### Exportação Avançada
- **PDF personalizado** — `lib/export/pdf.ts` reescrito com `PDFTemplate` interface
  - Logo customizada, cores de destaque, rodapé, cards de stats, timestamp opcional
  - `buildPDF()` aceita template como parâmetro
  - `exportarPDF()`/`compartilharPDF()`/`relatorioPDFComFotos()` aceitam template opcional
  - Seletor de 5 cores de destaque no painel de exportação
- **Export JSON** — `lib/export/json.ts` NOVO
  - `ExportJSON` interface: version, exportedAt, summary, apartments[]
  - `exportarJSON()` gera backup estruturado
  - `parseImportJSON()` para validação na importação
- **Backup automático** — `lib/autoBackup.ts` NOVO
  - `startAutoBackup()`/`stopAutoBackup()` timer baseado em `getBackupIntervalo()`
  - Upload automático para `/api/backup` com auth header
  - Auto-inicia na página quando `getBackupAutomatico()` está ativo

### Experiência
- **Filtro por status** — pills coloridos no filter bar
  - Todos/Pendente (vermelho)/Andamento (amarelo)/Concluido (verde)
  - `statusFilter` state filtra `aptosDoBloco` memo
- **Tutorial interativo** — `components/OnboardingTour.tsx` NOVO
  - 7 passos guiados: Bem-vindo, Torres, Captura, Filtros, Exportar, Config, Notificações
  - `shouldShowTutorial()`/`markTutorialDone()` via localStorage `vistoria_tutorial_v2`
  - Progress dots, skip/próximo, animações spring
- **Notificações push** — `lib/notificationsPush.ts` NOVO
  - `requestNotificationPermission()` com fallback in-app
  - `showBrowserNotification()`, `notifySyncComplete()`, `notifyBackupComplete()`, `notifyPrazoApto()`
- **Auto-retry falhas** — `SyncQueueScreen` auto-retry
  - Retry automático de itens pendentes após 30s offline
  - `retryItem()` + `syncAll()` sequencial

---

## v3.2.0 (25/07/2026)

### UI Premium (10 novas features)
- **Glassmorphism** — classes `.glass` e `.glass-subtle` com `backdrop-blur-xl` semitransparente
  - BottomNav: `glass-subtle` (bg-raised/50 + blur)
  - NotificationCenter: `glass` (bg-raised/60 + blur)
  - SyncBanner: `backdrop-blur-md`
- **Swipe actions** — gestos touch nos cards de apartamento
  - Swipe right → "Concluir" (verde, CheckCircle)
  - Swipe left → "Abrir" (accent, CaretRight)
  - Threshold: 80px, visual feedback com transform translateX
- **Skeleton premium** — shimmer animation + resolução cascata
  - `.skeleton` — shimmer animation 1.8s com CSS vars `--skeleton-bg` e `--skeleton-shimmer`
  - `.skeleton-resolve` — clip-path animation top-to-bottom 2s (ease-out)
  - BlocosGrid e lista de aptos usam skeleton no loading
- **Double-tap favoritar** — toque duplo (<300ms) alterna estrela amarela
  - Persistido em `localStorage` como `vistoria_favoritos` JSON array
  - Star icon (yellow) aparece ao lado do apto favoritado
- **Alto contraste** — tema saturado para melhor visibilidade
  - `html.high-contrast`: cores saturadas (#ff9944 accent, #44ffaa success, texto branco)
  - Toggle no filter bar com ícone `CircleHalf`
  - Setting persistido em `lib/settings.ts`
- **Filtros sticky** — barra de busca e filtros fixam no topo ao rolar
  - `sticky top-14 z-20` com backdrop-blur quando scrollY > 80
- **Gradientes temáticos** — cards com gradiente sutil baseado no status
  - Concluído: `from-success/5` | Em andamento: `from-warn/5`
- **Ícones animados** — notificações e sync com animações
  - sino: `animate-ring-bell` (oscilante 0.8s quando unread > 0)
  - SyncBanner: `animate-[spin-slow_2s_linear_infinite]` no ArrowClockwise
- **Exportar pendentes** — toggle "Pendentes" no export
  - Filtra aptos concluídos antes de exportar
  - Botão perigoso vermelho quando ativo
- **Skeleton resolução** — animação cascata de loading premium
  - `@keyframes resolve-down` com clip-path de 0% para 100% em 2s

### Security Hardening
- **`lib/auth.ts`** — NOVO: Server-side PIN auth middleware
  - `requireAdmin(req)` — valida x-app-pin contra ADMIN_PIN ou APP_PIN
  - `requireAnyPin(req)` — valida contra ADMIN_PIN, VIEWER_PIN ou APP_PIN
  - `AuthRole` type: `'admin' | 'viewer' | 'none'`
- **`lib/api.ts`** — NOVO: Client-side auth fetch helpers
  - `getAuthHeaders()` — lê PIN do localStorage
  - `authFetch(url, opts)` — fetch com headers de autenticação
- **PIN dual:** `ADMIN_PIN` (acesso total) + `VIEWER_PIN` (read-only)
- **Todas as API routes** agora requerem PIN auth
- **Client-side:** 20+ fetch calls atualizados para enviar `x-app-pin` header

### ProgressToast
- **`components/ProgressToast.tsx`** — NOVO: Toast premium com progress bar
  - `ProgressToastProvider` — contexto para feedback de sync
  - `useSyncProgress()` — hook: `showSyncProgress`, `updateSyncProgress`, `dismissSyncProgress`
  - Estados: syncing (spinner + shimmer), success (green check), error (red warning)
  - Animações: spring, shimmer overlay, auto-dismiss (3s success, 6s error)

### Bug Fixes
- **Gallery → capture navigation fix:** `normalizeBloco()` aplicado em 3 places
- **`lib/db.ts`** — `_syncConcluidosLock` flag para prevenir overwrites concorrentes
- **Acessibilidade:** Touch targets 44px (WCAG 2.2 AA)

---

## v3.1.0 (24/07/2026)

### Agenda/Scheduling System
- CRUD completo de agendamentos (GET/POST/PUT/DELETE)
- AgendaScreen, NovoAgendamentoModal, QuickScheduleModal, EditarAgendamentoModal
- Neon PostgreSQL tabela `agendamentos`

### Importar Fotos (Bulk Import)
- ImportarFotosModal — importação em lote de pastas
- Auto-detect torre e apto, preview antes de importar

### Drag-and-Drop
- @dnd-kit/core + @dnd-kit/sortable para reordenação de fotos

### Haptic Feedback
- Vibração em ações importantes

### Empty States
- Ilustrações SVG quando não há dados

### Watermark
- Marca d'água nas fotos exportadas

---

## v3.0.0 (18/07/2026)

### Modo Multi-Foto
- Botão "Manter na câmera" para captura contínua

### Compartilhar Relatório
- Link público via Vercel Blob (7 dias)

### Backup Agendado
- Backup periódico automático (30min/1h/6h/24h)

### Timer de Escaneamento
- Tempo por apto via timestamps das fotos

---

## v2.9.0 (18/07/2026)

### Notas por Foto
### Exportação por Período
### Mapa de Progresso (Heatmap)

---

## v2.8.0 (18/07/2026)

### Audit Log
### Scan Mode Pro (sonoro + vibração)
### HTML Report Export

---

## Infraestrutura
- **GitHub:** `https://github.com/Henrique1601/Vistoria-Cyble-App.git`
- **Vercel:** `https://vistoria-cyble-app.vercel.app`
- **Neon PostgreSQL:** projeto `withered-math-93982661`, DB `neondb`
- **Vercel Blob store:** `vistoria-cyble-app-public`
- **Env vars:** `ADMIN_PIN`, `VIEWER_PIN`, `APP_PIN`, `BLOB_READ_WRITE_TOKEN`, `DATABASE_URL`, `BLOB_STORE_ID`, `BLOB_WEBHOOK_PUBLIC_KEY`
