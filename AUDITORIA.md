# Auditoria visual do PopReport (03/12/2026)

Teste feito em 1366 px (computador) e 390 px (celular) nas 5 telas: início, busca, artista, playlists e criar playlist. Também foi feito o fluxo completo: criar playlist → buscar artista → abrir álbum → + nas faixas → ver a playlist. A Deezer e o Supabase foram simulados com dados de teste.

## Resultado final

| Verificação | Antes | Depois |
|---|---|---|
| Rolagem lateral no celular | 3 px na tela Playlists | 0 em todas as telas |
| Erros no console | 0 | 0 |
| Fontes carregadas | Syne e DM Sans | Syne e DM Sans (sem fonte reserva aparecendo) |
| Texto menor que 11 px | botão Entrar no celular (10 px) | nenhum |
| Testes unitários | passam | passam |

## Problemas encontrados e corrigidos

### Bugs
1. **Ranking "mais tocadas" era do Brasil, não do mundo.** O `/chart/0` da Deezer segue o país de quem acessa. Agora usa a playlist oficial "Top Worldwide" (Deezer Charts), com busca de reserva e atualização a cada 15 min.
2. **Três páginas desatualizadas.** `artist.html`, `library.html` e `form.html` não tinham a faixa de gêneros (marquee) e mantinham o título antigo do ranking. Agora as 4 páginas têm o mesmo HTML.
3. **Playlist no celular: títulos com uma letra por linha.** O botão Remover espremia o texto. Agora o Remover desce para uma segunda linha.
4. **Palavras quebradas no meio** ("razoavelmen-te"), na lateral "Mais ouvidas" e nas listas. Agora as quebras são só entre palavras, com até 2 linhas e reticências.
5. **"Playlists." saía da tela no celular** (rolagem lateral). O tamanho do título foi ajustado.
6. **Barra "Adicionando em" escondida atrás do menu fixo** e, no celular, com o nome da playlist espremido em uma coluna. Agora ela fica abaixo do menu, e os nomes rolam na horizontal.

### Lugares estranhos
7. **"Em alta" estava no fim da página**, depois de "Simples por fora". Agora vem logo depois da busca, como primeira seção.
8. **Numeração das seções pulava** (01, sem número, 03, sem número). Agora vai de 01 a 05 em sequência.
9. **Playlists: "3 músicas." aparecia acima dos botões e do título.** Agora aparece logo abaixo do nome da playlist.
10. **Rótulo "Etapa" sozinho no celular** (o número grande some no celular). Agora o rótulo some junto.
11. **"/ 04" desalinhado** do número grande da etapa.
12. **Passos 01–04 do "Monte sua playlist" quebravam em 3 + 1 no celular.** Agora formam uma grade 2 × 2.
13. **O texto da busca era cortado no celular.** Ficou "Artista, álbum ou música".
14. **O site não tinha rodapé.** Foi incluído um rodapé /frt com navegação, fontes dos dados e a marca gigante.

### Fontes estranhas
15. **Títulos em Syne com peso 800–900** e espaçamento apertado (artista, "Playlists.", "Monte sua playlist."): pesados e difíceis de ler. O peso passou para 600, como na regra /frt.
16. **Nomes de álbuns e músicas em Syne larga e negrito**, que quebravam em 3 a 4 linhas. Agora usam DM Sans, a fonte de leitura.

### Estilo /frt aplicado
17. Cantos retos em cartões de clima, listas, filtros, chips, barra de playlist, avisos e capas. Ficaram redondos só os botões de tocar e as fotos de artista.
18. Abas de filtro da busca com fundo em gradiente na opção ativa.
19. "Alterar meu nome" com rótulo técnico e ícone +, em vez do triângulo padrão do navegador.
20. Login novo: painel dividido, abas, campos com linha animada, mostrar senha, medidor de força e erros por campo.

## Segunda rodada: o que faltava (implementado e testado)

21. **Editar playlist** (nome e descrição), o "U" que faltava no CRUD de playlists. Funciona no navegador e no Supabase, recusa nome vazio ou repetido e continua salvo depois de recarregar.
22. **Nova tela Catálogo**, com CRUD completo de **artistas, álbuns, músicas e gêneros**: cadastrar, ver (com JOIN: álbum mostra o artista, música mostra álbum e artista), editar e apagar.
   - Cada usuário só edita e apaga o que cadastrou; o resto aparece como "Catálogo", sem botões. O banco (RLS) garante isso, não só a tela.
   - Gêneros do artista pela tabela N:N `artist_genres`.
   - Validação: campos obrigatórios, links `https://`, data AAAA ou AAAA-MM-DD, duração min:seg, faixa de 0 a 999 e gênero repetido.
   - Filtro por texto e opção "Só os meus".
   - Sem login, a tela pede para entrar.
23. **`supabase/schema.sql` reescrito** a partir das migrações reais do projeto. Agora roda num banco vazio, na ordem `schema.sql` → `seed.sql` → `le6_joins.sql`. O `seed.sql` ficou só com dados: antes ele também alterava regras e removia a origem "manual", o que quebraria o CRUD.
24. **Biografia**: quando a Wikipédia não tem o artista, a seção não aparece (antes mostrava "Biografia indisponível").
25. **Lateral "Mais ouvidas"** mais larga (400 px).
26. **Menu do celular** numa linha só (Descobrir, Playlists, Catálogo e Entrar).

### Como foi testado
- **Banco:** Postgres 16 vazio, simulando o Supabase (papéis `anon` e `authenticated` e `auth.uid()`), com dois usuários.
  - A cadastra, edita e apaga os próprios artistas, álbuns, músicas, gêneros e playlists.
  - B **não** edita nem apaga o que é de A, não cria registro com o dono falso de A e não vê as playlists de A.
  - Apagar um artista apaga os álbuns e as músicas dele (cascata).
  - As views com JOIN funcionam.
- **Testes automáticos (`npm run test:unit`):** 7 testes, incluindo o CRUD do catálogo e editar playlist.
- **Navegador (computador e celular):** 17 verificações na tela Catálogo, editar playlist, o fluxo completo de playlist e as 10 telas, sem rolagem lateral, sem erros e só com as fontes Syne e DM Sans.

## Sugestões de melhoria (ainda não feitas)

1. Editar playlist, CRUD do catálogo, `schema.sql`, biografia e lateral: **feitos na segunda rodada** (itens 21 a 25).
6. **Hero do celular com muito espaço vazio** acima do título (o disco 3D fica atrás do texto).
7. **Texto do "Sobre" muito apagado** até rolar a página (efeito de acender). Em telas grandes ele demora a ficar legível.
8. **Cartões de clima** usam cores próprias, fora da paleta do site; poderiam seguir o gradiente roxo e rosa.
9. **Botão + nas listas de playlist** (que adiciona em outra playlist) pode confundir quando a faixa já está na playlist aberta.
