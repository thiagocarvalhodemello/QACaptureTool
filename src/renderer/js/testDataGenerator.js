// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * QA Test Data Generator (Brazilian Person & Company)
 * Generates structurally valid CPF, CNPJ, RG, IE, CEP, Phones, and realistic QA profiles
 * modeled after 4Devs (gerador_de_pessoas & gerador_de_empresas) — 100% offline.
 */
(function (root) {
  const STATES = [
    { uf: 'AC', name: 'Acre', ddds: ['68'], fiscalDigit: 2, addresses: [
      { cep: '69900070', logradouro: 'Rua Quintino Bocaiúva', bairro: 'Centro', cidade: 'Rio Branco' },
      { cep: '69900094', logradouro: 'Travessa da Catedral', bairro: 'Centro', cidade: 'Rio Branco' }
    ] },
    { uf: 'AL', name: 'Alagoas', ddds: ['82'], fiscalDigit: 4, addresses: [
      { cep: '57020070', logradouro: 'Rua do Sol', bairro: 'Centro', cidade: 'Maceió' },
      { cep: '57035180', logradouro: 'Avenida Álvaro Otacílio', bairro: 'Ponta Verde', cidade: 'Maceió' },
      { cep: '57050000', logradouro: 'Avenida Fernandes Lima', bairro: 'Farol', cidade: 'Maceió' }
    ] },
    { uf: 'AM', name: 'Amazonas', ddds: ['92', '97'], fiscalDigit: 2, addresses: [
      { cep: '69005040', logradouro: 'Rua Miranda Leão', bairro: 'Centro', cidade: 'Manaus' },
      { cep: '69010060', logradouro: 'Rua 10 de Julho', bairro: 'Centro', cidade: 'Manaus' },
      { cep: '69057000', logradouro: 'Avenida Mário Ypiranga', bairro: 'Adrianópolis', cidade: 'Manaus' }
    ] },
    { uf: 'AP', name: 'Amapá', ddds: ['96'], fiscalDigit: 2, addresses: [
      { cep: '68900073', logradouro: 'Avenida FAB', bairro: 'Central', cidade: 'Macapá' },
      { cep: '68900010', logradouro: 'Avenida Coaracy Nunes', bairro: 'Central', cidade: 'Macapá' }
    ] },
    { uf: 'BA', name: 'Bahia', ddds: ['71', '73', '74', '75', '77'], fiscalDigit: 5, addresses: [
      { cep: '40015000', logradouro: 'Rua Portugal', bairro: 'Comércio', cidade: 'Salvador' },
      { cep: '41820021', logradouro: 'Avenida Tancredo Neves', bairro: 'Caminho das Árvores', cidade: 'Salvador' }
    ] },
    { uf: 'CE', name: 'Ceará', ddds: ['85', '88'], fiscalDigit: 3, addresses: [
      { cep: '60025100', logradouro: 'Rua Major Facundo', bairro: 'Centro', cidade: 'Fortaleza' },
      { cep: '60160230', logradouro: 'Avenida Dom Luís', bairro: 'Meireles', cidade: 'Fortaleza' },
      { cep: '60175047', logradouro: 'Avenida Santos Dumont', bairro: 'Papicu', cidade: 'Fortaleza' }
    ] },
    { uf: 'DF', name: 'Distrito Federal', ddds: ['61'], fiscalDigit: 1, addresses: [
      { cep: '70040010', logradouro: 'SBN Quadra 1', bairro: 'Asa Norte', cidade: 'Brasília' },
      { cep: '70070150', logradouro: 'SCTS', bairro: 'Zona Cívico-Administrativa', cidade: 'Brasília' },
      { cep: '70390125', logradouro: 'SEPS 712/912', bairro: 'Asa Sul', cidade: 'Brasília' }
    ] },
    { uf: 'ES', name: 'Espírito Santo', ddds: ['27', '28'], fiscalDigit: 7, addresses: [
      { cep: '29010120', logradouro: 'Rua Duque de Caxias', bairro: 'Centro', cidade: 'Vitória' },
      { cep: '29055310', logradouro: 'Rua José Teixeira', bairro: 'Praia do Canto', cidade: 'Vitória' },
      { cep: '29060010', logradouro: 'Rua Aristóbulo Barbosa Leão', bairro: 'Jardim da Penha', cidade: 'Vitória' }
    ] },
    { uf: 'GO', name: 'Goiás', ddds: ['62', '64'], fiscalDigit: 1, addresses: [
      { cep: '74003010', logradouro: 'Praça Doutor Pedro Ludovico Teixeira', bairro: 'Setor Central', cidade: 'Goiânia' },
      { cep: '74120020', logradouro: 'Rua 10', bairro: 'Setor Oeste', cidade: 'Goiânia' },
      { cep: '74150140', logradouro: 'Rua 13', bairro: 'Setor Marista', cidade: 'Goiânia' }
    ] },
    { uf: 'MA', name: 'Maranhão', ddds: ['98', '99'], fiscalDigit: 3, addresses: [
      { cep: '65010030', logradouro: 'Rua Afonso Pena', bairro: 'Centro', cidade: 'São Luís' },
      { cep: '65075441', logradouro: 'Avenida Coronel Colares Moreira', bairro: 'Renascença', cidade: 'São Luís' }
    ] },
    { uf: 'MG', name: 'Minas Gerais', ddds: ['31', '32', '33', '34', '35', '37', '38'], fiscalDigit: 6, addresses: [
      { cep: '30130010', logradouro: 'Praça Sete de Setembro', bairro: 'Centro', cidade: 'Belo Horizonte' },
      { cep: '30112010', logradouro: 'Rua Antônio de Albuquerque', bairro: 'Savassi', cidade: 'Belo Horizonte' },
      { cep: '30140071', logradouro: 'Rua dos Aimorés', bairro: 'Boa Viagem', cidade: 'Belo Horizonte' }
    ] },
    { uf: 'MS', name: 'Mato Grosso do Sul', ddds: ['67'], fiscalDigit: 1, addresses: [
      { cep: '79002070', logradouro: 'Avenida Afonso Pena', bairro: 'Centro', cidade: 'Campo Grande' },
      { cep: '79002363', logradouro: 'Rua Rui Barbosa', bairro: 'Centro', cidade: 'Campo Grande' },
      { cep: '79021000', logradouro: 'Rua Ceará', bairro: 'Santa Fé', cidade: 'Campo Grande' }
    ] },
    { uf: 'MT', name: 'Mato Grosso', ddds: ['65', '66'], fiscalDigit: 1, addresses: [
      { cep: '78005000', logradouro: 'Rua Engenheiro Ricardo Franco', bairro: 'Centro-Norte', cidade: 'Cuiabá' },
      { cep: '78043405', logradouro: 'Rua Estevão de Mendonça', bairro: 'Quilombo', cidade: 'Cuiabá' },
      { cep: '78020400', logradouro: 'Rua Comandante Costa', bairro: 'Centro-Sul', cidade: 'Cuiabá' }
    ] },
    { uf: 'PA', name: 'Pará', ddds: ['91', '93', '94'], fiscalDigit: 2, addresses: [
      { cep: '66010000', logradouro: 'Avenida Presidente Vargas', bairro: 'Campina', cidade: 'Belém' },
      { cep: '66035145', logradouro: 'Avenida Nazaré', bairro: 'Nazaré', cidade: 'Belém' },
      { cep: '66055080', logradouro: 'Rua Bernal do Couto', bairro: 'Umarizal', cidade: 'Belém' }
    ] },
    { uf: 'PB', name: 'Paraíba', ddds: ['83'], fiscalDigit: 4, addresses: [
      { cep: '58013000', logradouro: 'Rua Visconde de Pelotas', bairro: 'Centro', cidade: 'João Pessoa' },
      { cep: '58039000', logradouro: 'Avenida Presidente Epitácio Pessoa', bairro: 'Tambaú', cidade: 'João Pessoa' },
      { cep: '58040440', logradouro: 'Avenida Dom Pedro II', bairro: 'Torre', cidade: 'João Pessoa' }
    ] },
    { uf: 'PE', name: 'Pernambuco', ddds: ['81', '87'], fiscalDigit: 4, addresses: [
      { cep: '50010000', logradouro: 'Avenida Guararapes', bairro: 'Santo Antônio', cidade: 'Recife' },
      { cep: '51020000', logradouro: 'Avenida Boa Viagem', bairro: 'Boa Viagem', cidade: 'Recife' }
    ] },
    { uf: 'PI', name: 'Piauí', ddds: ['86', '89'], fiscalDigit: 3, addresses: [
      { cep: '64000010', logradouro: 'Avenida Maranhão', bairro: 'Centro', cidade: 'Teresina' },
      { cep: '64001020', logradouro: 'Avenida Frei Serafim', bairro: 'Centro', cidade: 'Teresina' }
    ] },
    { uf: 'PR', name: 'Paraná', ddds: ['41', '42', '43', '44', '45', '46'], fiscalDigit: 9, addresses: [
      { cep: '80020310', logradouro: 'Rua XV de Novembro', bairro: 'Centro', cidade: 'Curitiba' },
      { cep: '80250210', logradouro: 'Avenida Sete de Setembro', bairro: 'Centro', cidade: 'Curitiba' },
      { cep: '80010010', logradouro: 'Rua Marechal Deodoro', bairro: 'Centro', cidade: 'Curitiba' }
    ] },
    { uf: 'RJ', name: 'Rio de Janeiro', ddds: ['21', '22', '24'], fiscalDigit: 7, addresses: [
      { cep: '20040020', logradouro: 'Praça Pio X', bairro: 'Centro', cidade: 'Rio de Janeiro' },
      { cep: '22021001', logradouro: 'Avenida Atlântica', bairro: 'Copacabana', cidade: 'Rio de Janeiro' },
      { cep: '22250040', logradouro: 'Praia Botafogo', bairro: 'Botafogo', cidade: 'Rio de Janeiro' }
    ] },
    { uf: 'RN', name: 'Rio Grande do Norte', ddds: ['84'], fiscalDigit: 4, addresses: [
      { cep: '59010000', logradouro: 'Avenida Presidente Café Filho', bairro: 'Praia do Meio', cidade: 'Natal' },
      { cep: '59090000', logradouro: 'Avenida Engenheiro Roberto Freire', bairro: 'Ponta Negra', cidade: 'Natal' },
      { cep: '59020100', logradouro: 'Avenida Afonso Pena', bairro: 'Tirol', cidade: 'Natal' }
    ] },
    { uf: 'RO', name: 'Rondônia', ddds: ['69'], fiscalDigit: 2, addresses: [
      { cep: '76801059', logradouro: 'Avenida Presidente Dutra', bairro: 'Centro', cidade: 'Porto Velho' },
      { cep: '76804076', logradouro: 'Rua Quintino Bocaiúva', bairro: 'São Cristóvão', cidade: 'Porto Velho' },
      { cep: '76820408', logradouro: 'Avenida Prefeito Chiquilito Erse', bairro: 'Flodoaldo Pontes Pinto', cidade: 'Porto Velho' }
    ] },
    { uf: 'RR', name: 'Roraima', ddds: ['95'], fiscalDigit: 2, addresses: [
      { cep: '69301380', logradouro: 'Praça Centro Cívico', bairro: 'Centro', cidade: 'Boa Vista' },
      { cep: '69305070', logradouro: 'Rua Dom José Nepote', bairro: 'São Francisco', cidade: 'Boa Vista' }
    ] },
    { uf: 'RS', name: 'Rio Grande do Sul', ddds: ['51', '53', '54', '55'], fiscalDigit: 0, addresses: [
      { cep: '90010150', logradouro: 'Praça da Alfândega', bairro: 'Centro Histórico', cidade: 'Porto Alegre' },
      { cep: '90570020', logradouro: 'Rua Tobias da Silva', bairro: 'Moinhos de Vento', cidade: 'Porto Alegre' },
      { cep: '90040191', logradouro: 'Avenida Venâncio Aires', bairro: 'Azenha', cidade: 'Porto Alegre' }
    ] },
    { uf: 'SC', name: 'Santa Catarina', ddds: ['47', '48', '49'], fiscalDigit: 9, addresses: [
      { cep: '88010400', logradouro: 'Praça Quinze de Novembro', bairro: 'Centro', cidade: 'Florianópolis' },
      { cep: '88015200', logradouro: 'Avenida Rio Branco', bairro: 'Centro', cidade: 'Florianópolis' },
      { cep: '88040400', logradouro: 'Avenida Desembargador Vítor Lima', bairro: 'Trindade', cidade: 'Florianópolis' }
    ] },
    { uf: 'SE', name: 'Sergipe', ddds: ['79'], fiscalDigit: 5, addresses: [
      { cep: '49010390', logradouro: 'Rua Lagarto', bairro: 'Centro', cidade: 'Aracaju' },
      { cep: '49020010', logradouro: 'Avenida Governador Paulo Barreto de Menezes', bairro: 'Treze de Julho', cidade: 'Aracaju' },
      { cep: '49035190', logradouro: 'Rua Urbano Neto', bairro: 'Coroa do Meio', cidade: 'Aracaju' }
    ] },
    { uf: 'SP', name: 'São Paulo', ddds: ['11', '12', '13', '14', '15', '16', '17', '18', '19'], fiscalDigit: 8, addresses: [
      { cep: '01310100', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', cidade: 'São Paulo' },
      { cep: '01311000', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', cidade: 'São Paulo' },
      { cep: '04538132', logradouro: 'Avenida Brigadeiro Faria Lima', bairro: 'Itaim Bibi', cidade: 'São Paulo' }
    ] },
    { uf: 'TO', name: 'Tocantins', ddds: ['63'], fiscalDigit: 1, addresses: [
      { cep: '77001002', logradouro: 'Praça Girassóis', bairro: 'Plano Diretor Norte', cidade: 'Palmas' },
      { cep: '77015004', logradouro: 'Quadra ACSU SO 10 Rua NS A', bairro: 'Plano Diretor Sul', cidade: 'Palmas' },
      { cep: '77020016', logradouro: 'Quadra ACSE 1 Rua de Pedestre SE 3', bairro: 'Plano Diretor Sul', cidade: 'Palmas' }
    ] }
  ];

  const MALE_FIRST_NAMES = [
    'Lucas', 'Gabriel', 'Matheus', 'Rafael', 'Thiago', 'Bruno', 'Felipe', 'Gustavo',
    'Rodrigo', 'Henrique', 'Leonardo', 'Eduardo', 'Daniel', 'Vinícius', 'Marcelo',
    'André', 'Caio', 'Pedro', 'Diego', 'Fábio', 'Renato', 'Alexandre', 'Murilo', 'Igor'
  ];

  const FEMALE_FIRST_NAMES = [
    'Ana', 'Mariana', 'Juliana', 'Camila', 'Fernanda', 'Beatriz', 'Larissa', 'Patrícia',
    'Amanda', 'Letícia', 'Gabriela', 'Carolina', 'Bruna', 'Natália', 'Vanessa',
    'Rafaela', 'Bianca', 'Aline', 'Renata', 'Tatiana', 'Isabela', 'Priscila', 'Helena', 'Sofia'
  ];

  const LAST_NAMES = [
    'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira',
    'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes',
    'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Rocha', 'Dias', 'Nascimento', 'Monteiro',
    'Mendes', 'Cardoso', 'Teixeira', 'Melo', 'Castro', 'Araújo'
  ];

  const STREET_PREFIXES = ['Rua', 'Avenida', 'Alameda', 'Travessa', 'Praça'];
  const STREET_NAMES = [
    'das Flores', 'Paulista', 'Brasil', 'Sete de Setembro', 'XV de Novembro',
    'Tiradentes', 'Santos Dumont', 'Dom Pedro II', 'das Acácias', 'dos Ipês',
    'Presidente Vargas', 'Rio Branco', 'São João', 'Marechal Deodoro', 'das Palmeiras',
    'Bandeirantes', 'Independência', 'Boa Vista', 'Santa Catarina', 'Amazonas'
  ];
  const NEIGHBORHOODS = [
    'Centro', 'Jardim América', 'Vila Nova', 'Bela Vista', 'Boa Viagem',
    'Moema', 'Pinheiros', 'Savassi', 'Botafogo', 'Copacabana',
    'Santa Efigênia', 'Água Verde', 'Moinhos de Vento', 'Meireles', 'Aldeota'
  ];

  const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const COLORS = ['Azul', 'Verde', 'Preto', 'Branco', 'Vermelho', 'Amarelo', 'Cinza', 'Roxo', 'Laranja'];

  const COMPANY_PREFIXES = [
    'Tech', 'Nova', 'Alfa', 'Prime', 'Vértice', 'Horizonte', 'Brasil', 'Sul',
    'Atlântico', 'Global', 'Ágil', 'Conexão', 'Estrela', 'Nexus', 'Quantum', 'Vanguarda'
  ];
  const COMPANY_CORES = [
    'Soluções', 'Sistemas', 'Comércio', 'Serviços', 'Engenharia', 'Logística',
    'Consultoria', 'Tecnologia', 'Indústria', 'Distribuidora', 'Alimentos', 'Digital'
  ];
  const COMPANY_SUFFIXES = ['Ltda', 'S.A.', 'ME', 'EPP', 'EIRELI'];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function stripAccents(str) {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function resolveState(uf) {
    if (uf && uf !== 'random') {
      const found = STATES.find((s) => s.uf === uf.toUpperCase());
      if (found) return found;
    }
    return pick(STATES);
  }

  function generateCPF(formatted = true, stateUF = 'random') {
    const st = resolveState(stateUF);
    const digits = [];
    for (let i = 0; i < 8; i++) digits.push(randInt(0, 9));
    digits.push(st.fiscalDigit);

    let sum = 0;
    for (let i = 0; i < 9; i++) sum += digits[i] * (10 - i);
    let d1 = 11 - (sum % 11);
    if (d1 >= 10) d1 = 0;
    digits.push(d1);

    sum = 0;
    for (let i = 0; i < 10; i++) sum += digits[i] * (11 - i);
    let d2 = 11 - (sum % 11);
    if (d2 >= 10) d2 = 0;
    digits.push(d2);

    const raw = digits.join('');
    if (!formatted) return raw;
    return `${raw.slice(0, 3)}.${raw.slice(3, 6)}.${raw.slice(6, 9)}-${raw.slice(9, 11)}`;
  }

  function generateCNPJ(formatted = true) {
    const digits = [];
    for (let i = 0; i < 8; i++) digits.push(randInt(0, 9));
    digits.push(0, 0, 0, 1);

    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += digits[i] * w1[i];
    let d1 = sum % 11;
    d1 = d1 < 2 ? 0 : 11 - d1;
    digits.push(d1);

    const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    sum = 0;
    for (let i = 0; i < 13; i++) sum += digits[i] * w2[i];
    let d2 = sum % 11;
    d2 = d2 < 2 ? 0 : 11 - d2;
    digits.push(d2);

    const raw = digits.join('');
    if (!formatted) return raw;
    return `${raw.slice(0, 2)}.${raw.slice(2, 5)}.${raw.slice(5, 8)}/${raw.slice(8, 12)}-${raw.slice(12, 14)}`;
  }

  function generateRG(formatted = true) {
    const digits = [];
    digits.push(randInt(1, 5));
    for (let i = 1; i < 8; i++) digits.push(randInt(0, 9));

    let sum = 0;
    for (let i = 0; i < 8; i++) sum += digits[i] * (2 + i);
    const rem = sum % 11;
    const dv = rem === 10 ? 'X' : String(rem === 0 ? 0 : 11 - rem);
    const dvChar = dv === '10' ? 'X' : dv === '11' ? '0' : dv;

    const raw = digits.join('') + dvChar;
    if (!formatted) return raw;
    return `${raw.slice(0, 2)}.${raw.slice(2, 5)}.${raw.slice(5, 8)}-${raw.slice(8)}`;
  }

  function generateIE(stateUF = 'SP', formatted = true) {
    const uf = (stateUF || 'SP').toUpperCase();
    const randDigits = (len) => Array.from({ length: len }, () => randInt(0, 9)).join('');
    let raw;
    if (uf === 'SP') {
      raw = randDigits(12);
      return formatted ? `${raw.slice(0, 3)}.${raw.slice(3, 6)}.${raw.slice(6, 9)}.${raw.slice(9, 12)}` : raw;
    }
    if (uf === 'RJ') {
      raw = randDigits(8);
      return formatted ? `${raw.slice(0, 2)}.${raw.slice(2, 5)}.${raw.slice(5, 7)}-${raw.slice(7)}` : raw;
    }
    if (uf === 'MG') {
      raw = randDigits(13);
      return formatted ? `${raw.slice(0, 3)}.${raw.slice(3, 6)}.${raw.slice(6, 9)}/${raw.slice(9, 13)}` : raw;
    }
    if (uf === 'RS') {
      raw = randDigits(10);
      return formatted ? `${raw.slice(0, 3)}/${raw.slice(3, 10)}` : raw;
    }
    raw = randDigits(9);
    return formatted ? `${raw.slice(0, 2)}.${raw.slice(2, 5)}.${raw.slice(5, 8)}-${raw.slice(8)}` : raw;
  }

  function formatCEP(rawCep, formatted = true) {
    if (!formatted) return rawCep;
    return `${rawCep.slice(0, 5)}-${rawCep.slice(5, 8)}`;
  }

  function generateCEP(stateObj, formatted = true) {
    const st = stateObj || pick(STATES);
    const addr = pick(st.addresses);
    return formatCEP(addr.cep, formatted);
  }

  function generatePhone(stateObj, isMobile = false, formatted = true) {
    const st = stateObj || pick(STATES);
    const ddd = pick(st.ddds);
    if (isMobile) {
      const part1 = '9' + String(randInt(8000, 9999));
      const part2 = String(randInt(1000, 9999));
      return formatted ? `(${ddd}) ${part1}-${part2}` : `${ddd}${part1}${part2}`;
    }
    const part1 = String(randInt(2000, 3999));
    const part2 = String(randInt(1000, 9999));
    return formatted ? `(${ddd}) ${part1}-${part2}` : `${ddd}${part1}${part2}`;
  }

  function getZodiacSign(day, month) {
    if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'Áries';
    if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'Touro';
    if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return 'Gêmeos';
    if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return 'Câncer';
    if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'Leão';
    if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'Virgem';
    if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return 'Libra';
    if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return 'Escorpião';
    if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return 'Sagitário';
    if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return 'Capricórnio';
    if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'Aquário';
    return 'Peixes';
  }

  function generatePassword(length = 12) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let out = '';
    for (let i = 0; i < length; i++) {
      out += chars[randInt(0, chars.length - 1)];
    }
    return out;
  }

  function generateFullName(gender) {
    const first = gender === 'F' ? pick(FEMALE_FIRST_NAMES) : pick(MALE_FIRST_NAMES);
    const mid = pick(LAST_NAMES);
    let last = pick(LAST_NAMES);
    if (last === mid) last = pick(LAST_NAMES);
    return `${first} ${mid} ${last}`;
  }

  function generatePerson(options = {}) {
    const formatted = options.formatted !== false;
    const st = resolveState(options.state || 'random');
    const gender = options.gender === 'M' || options.gender === 'F'
      ? options.gender
      : (Math.random() < 0.5 ? 'M' : 'F');

    const nowYear = new Date().getFullYear();
    const parsedAge = parseInt(options.age, 10);
    const age = (!isNaN(parsedAge) && parsedAge >= 18 && parsedAge <= 95)
      ? parsedAge
      : randInt(18, 75);

    const birthYear = nowYear - age;
    const birthMonth = randInt(1, 12);
    const birthDay = randInt(1, 28);
    const dataNasc = `${pad2(birthDay)}/${pad2(birthMonth)}/${birthYear}`;

    const nome = generateFullName(gender);
    const familyLast = nome.split(' ').slice(-1)[0];
    const mae = `${pick(FEMALE_FIRST_NAMES)} ${pick(LAST_NAMES)} ${familyLast}`;
    const pai = `${pick(MALE_FIRST_NAMES)} ${pick(LAST_NAMES)} ${familyLast}`;

    const emailSlug = stripAccents(nome).toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
    const emailDomain = pick(['gmail.com', 'outlook.com', 'yahoo.com.br', 'uol.com.br', 'teste.qa.br']);
    const email = `${emailSlug}${randInt(10, 99)}@${emailDomain}`;

    const alturaMeters = (randInt(152, 194) / 100).toFixed(2).replace('.', ',');
    const peso = `${randInt(52, 105)} kg`;

    const addr = pick(st.addresses);

    return {
      nome,
      cpf: generateCPF(formatted, st.uf),
      rg: generateRG(formatted),
      data_nasc: dataNasc,
      idade: String(age),
      sexo: gender === 'F' ? 'Feminino' : 'Masculino',
      signo: getZodiacSign(birthDay, birthMonth),
      mae,
      pai,
      email,
      senha: generatePassword(12),
      cep: formatCEP(addr.cep, formatted),
      endereco: addr.logradouro,
      numero: String(randInt(10, 2450)),
      bairro: addr.bairro,
      cidade: addr.cidade,
      estado: st.uf,
      telefone_fixo: generatePhone(st, false, formatted),
      celular: generatePhone(st, true, formatted),
      altura: `${alturaMeters} m`,
      peso,
      tipo_sanguineo: pick(BLOOD_TYPES),
      cor: pick(COLORS)
    };
  }

  function generateCompany(options = {}) {
    const formatted = options.formatted !== false;
    const st = resolveState(options.state || 'random');
    const parsedAge = parseInt(options.age, 10);
    const years = (!isNaN(parsedAge) && parsedAge >= 1 && parsedAge <= 60)
      ? parsedAge
      : randInt(1, 25);

    const openYear = new Date().getFullYear() - years;
    const openMonth = randInt(1, 12);
    const openDay = randInt(1, 28);
    const dataAbertura = `${pad2(openDay)}/${pad2(openMonth)}/${openYear}`;

    const p1 = pick(COMPANY_PREFIXES);
    const c1 = pick(COMPANY_CORES);
    const suffix = pick(COMPANY_SUFFIXES);
    const nomeFantasia = `${p1} ${c1}`;
    const nome = `${p1} ${c1} ${suffix}`;

    const domainSlug = stripAccents(nomeFantasia).toLowerCase().replace(/[^a-z0-9]+/g, '');
    const site = `https://www.${domainSlug}.com.br`;
    const email = `contato@${domainSlug}.com.br`;

    const addr = pick(st.addresses);

    return {
      nome,
      nome_fantasia: nomeFantasia,
      cnpj: generateCNPJ(formatted),
      inscricao_estadual: generateIE(st.uf, formatted),
      data_abertura: dataAbertura,
      site,
      email,
      cep: formatCEP(addr.cep, formatted),
      endereco: addr.logradouro,
      numero: String(randInt(10, 3500)),
      bairro: addr.bairro,
      cidade: addr.cidade,
      estado: st.uf,
      telefone_fixo: generatePhone(st, false, formatted),
      celular: generatePhone(st, true, formatted)
    };
  }

  const api = {
    STATES,
    generateCPF,
    generateCNPJ,
    generateRG,
    generateIE,
    generateCEP,
    generatePhone,
    generatePerson,
    generateCompany
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TestDataGenerator = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
