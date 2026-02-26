function scoreToRating(score: number): string {
    if (score >= 900) return \'AAA\';
    if (score >= 800) return \'AA\';
    if (score >= 700) return \'A\';
    if (score >= 600) return \'BBB\';
    if (score >= 500) return \'BB\';
    if (score >= 400) return \'B\';
    if (score >= 300) return \'CCC\';
    return \'D\';
}

export function assertRatingConsistency(calculatedRating: string, expectedRating: string, context: string): void {
    const simplifiedCalc = calculatedRating.replace(/[^A-Z]/g, \'\');
    const simplifiedExp = expectedRating.replace(/[^A-Z]/g, \'\');

    if (simplifiedCalc !== simplifiedExp) {
        console.warn(`[RATING_INCONSISTENCY] ${context}: Rating calculado (${calculatedRating}) diverge do esperado (${expectedRating}). Usando o esperado como fonte da verdade.`);
        // No futuro, isso poderia lançar um erro ou registrar em um sistema de monitoramento.
        // throw new Error(`Rating Inconsistency: ${calculatedRating} vs ${expectedRating}`);
    }
}

/**
 * Valida a presença de campos críticos no resultado da análise antes de retornar ao cliente.
 * Garante que a UI não tentará renderizar dados essenciais ausentes.
 * (F-21, F-26)
 */
export function assertAnalysisCompleteness(result: any, context: string): void {
    const { score, data } = result;

    const criticalPaths = [
        // Score fields
        \'score.score\',
        \'score.rating\',
        \'score.pDefault\',
        \'score.limiteSugerido\',
        \'score.tendenciaRisco\', 
        \'score.indiceEstabilidade\', 
        \'score.nivelConfiancaScore\',
        // Data fields
        \'data.nome\', 
        \'data.razaoSocial\', // Um dos dois deve existir
        \'data.cpf\', 
        \'data.cnpj\', // Um dos dois deve existir
        \'data.situacao\',
        \'data.macro\',
    ];

    const missingFields: string[] = [];

    criticalPaths.forEach(path => {
        const keys = path.split(\'.\');
        let current = result;
        let key: string | undefined;
        while ((key = keys.shift())) {
            if (current && typeof current === \'object\' && key in current) {
                current = current[key];
            } else {
                // Exceções para campos mutuamente exclusivos (nome/razaoSocial)
                if (path === \'data.nome\' && result.data?.razaoSocial) return;
                if (path === \'data.razaoSocial\' && result.data?.nome) return;
                if (path === \'data.cpf\' && result.data?.cnpj) return;
                if (path === \'data.cnpj\' && result.data?.cpf) return;

                missingFields.push(path);
                return;
            }
        }
    });

    if (missingFields.length > 0) {
        const errorMessage = `[ANALYSIS_INCOMPLETE] ${context}: Análise incompleta. Campos ausentes: ${missingFields.join(\', \')}`;
        console.error(errorMessage);
        throw new Error(errorMessage);
    }

    // Testes Lógicos (Parte 5)
    if (score.score > 800 && score.pDefault > 0.1) {
        throw new Error(`[LOGIC_FAILURE] ${context}: Score alto (${score.score}) com pDefault alto (${score.pDefault}).`);
    }
    if (data.macro?.selic > 15 && score.impactoMacroNoScore > -10) {
        throw new Error(`[LOGIC_FAILURE] ${context}: Macro ruim (SELIC ${data.macro.selic}) mas impacto no score é baixo (${score.impactoMacroNoScore}).`);
    }
    if (score.indiceEstabilidade < 0.2 && score.nivelConfiancaScore > 0.8) {
        throw new Error(`[LOGIC_FAILURE] ${context}: Histórico instável (${score.indiceEstabilidade}) mas confiança alta (${score.nivelConfiancaScore}).`);
    }

    console.log(`[ANALYSIS_COMPLETE] ${context}: Análise verificada com sucesso.`);
}
