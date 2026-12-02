-- ============================================================================
-- SisBib-Choró — Script de Povoamento Inicial do Acervo (30 obras)
-- Execute no SQL Editor do Supabase (idempotente: pode rodar mais de uma vez).
-- ============================================================================

INSERT INTO public.obras (
    titulo,
    autor,
    categoria,
    codigo_barras,
    classificacao_etaria,
    quantidade_total,
    quantidade_disponivel
)
VALUES
    -- Literatura Cearense
    ('O Quinze', 'Rachel de Queiroz', 'Literatura Cearense', '9788503011051', 12, 5, 5),
    ('Iracema', 'José de Alencar', 'Literatura Cearense', '9788508152940', NULL, 6, 6),
    ('Cante Lá Que Eu Canto Cá', 'Patativa do Assaré', 'Poesia', '9788532604521', NULL, 4, 4),
    ('A Fome', 'Rodolfo Teófilo', 'Literatura Cearense', '9788575294819', 14, 3, 3),
    ('A Cabeça do Santo', 'Socorro Acioli', 'Literatura Cearense', '9788535923827', 12, 4, 4),
    ('O Cabeleira', 'Franklin Távora', 'Literatura Cearense', '9788572326124', 12, 2, 2),
    ('Memorial de Maria Moura', 'Rachel de Queiroz', 'Literatura Cearense', '9788503004626', 14, 3, 3),

    -- Literatura Brasileira
    ('Dom Casmurro', 'Machado de Assis', 'Literatura Brasileira', '9788525406262', 12, 5, 5),
    ('Memórias Póstumas de Brás Cubas', 'Machado de Assis', 'Literatura Brasileira', '9788535911114', 14, 4, 4),
    ('Vidas Secas', 'Graciliano Ramos', 'Literatura Brasileira', '9788501012074', 12, 6, 6),
    ('Capitães da Areia', 'Jorge Amado', 'Literatura Brasileira', '9788535911695', 14, 4, 0),
    ('Auto da Compadecida', 'Ariano Suassuna', 'Teatro', '9788520938393', NULL, 5, 5),
    ('A Hora da Estrela', 'Clarice Lispector', 'Literatura Brasileira', '9788532531582', 12, 4, 4),
    ('Quarto de Despejo: Diário de uma Favelada', 'Carolina Maria de Jesus', 'Biografia e Memórias', '9788508171279', 12, 5, 5),
    ('Ponciá Vicêncio', 'Conceição Evaristo', 'Literatura Brasileira', '9788534705318', 14, 3, 3),
    ('Grande Sertão: Veredas', 'João Guimarães Rosa', 'Literatura Brasileira', '9788535931983', 14, 2, 2),
    ('O Cortiço', 'Aluísio Azevedo', 'Literatura Brasileira', '9788508134939', 16, 4, 4),
    ('Torto Arado', 'Itamar Vieira Junior', 'Literatura Brasileira', '9786580309313', 14, 4, 3),

    -- Infantojuvenil
    ('O Menino Maluquinho', 'Ziraldo', 'Infantojuvenil', '9788506055106', NULL, 6, 6),
    ('Reinações de Narizinho', 'Monteiro Lobato', 'Infantojuvenil', '9788525043931', NULL, 4, 4),
    ('Marcelo, Marmelo, Martelo', 'Ruth Rocha', 'Infantojuvenil', '9788516071424', NULL, 5, 5),
    ('A Droga da Obediência', 'Pedro Bandeira', 'Infantojuvenil', '9788516095826', 10, 4, 4),
    ('O Pequeno Príncipe', 'Antoine de Saint-Exupéry', 'Infantojuvenil', '9788595081512', NULL, 7, 7),
    ('Bisa Bia, Bisa Bel', 'Ana Maria Machado', 'Infantojuvenil', '9788516060244', NULL, 3, 3),

    -- Literatura Estrangeira
    ('1984', 'George Orwell', 'Literatura Estrangeira', '9788535914849', 14, 4, 4),
    ('A Revolução dos Bichos', 'George Orwell', 'Literatura Estrangeira', '9788535909555', 12, 5, 5),
    ('Cem Anos de Solidão', 'Gabriel García Márquez', 'Literatura Estrangeira', '9788501012075', 16, 3, 3),
    ('A Metamorfose', 'Franz Kafka', 'Literatura Estrangeira', '9788571646858', 14, 3, 3),

    -- História, Ciências e Referência
    ('Uma Breve História do Tempo', 'Stephen Hawking', 'Ciências', '9788580576467', 12, 3, 3),
    ('História do Ceará', 'Simone de Souza (Org.)', 'História', '9788575631195', NULL, 4, 4)
ON CONFLICT (codigo_barras) DO NOTHING;
