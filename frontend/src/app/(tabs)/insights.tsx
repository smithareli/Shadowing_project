import React from 'react';
import { useEffect, useState } from 'react';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { ActivityIndicator, StyleSheet, View, Text, ScrollView } from 'react-native';
import {useAuth} from '@/lib/auth-context';
import { useColorScheme } from 'react-native';
import { Colors } from '@/constants/theme';
import type { Recommendation } from "@/lib/recommendations";
import { mapRec } from "@/lib/recommendations";
import RecommendationCard from "@/components/recommentations"




export default function InsightsScreen() {
    const scheme = useColorScheme() ?? 'light';
    const theme = Colors[scheme];
      const [phase, setPhase] = useState<string | null>(null);
      const [recs, setRecs] = useState<Recommendation[]>([]);
      const [symptoms, setSymptoms] = useState<string[]>([]);
      const [tips, setTips] = useState<string[]>([]);
      const [loading, setLoading] = useState(true);
      const { userId } = useAuth();
      const BACKEND_URL='https://shadowing-project.onrender.com';
       const applyResponse = (json: any) => {
        if (Array.isArray(json.recommendations)) setRecs(json.recommendations.map(mapRec));
        if (Array.isArray(json.symptoms)) setSymptoms(json.symptoms.map(String));
        if (Array.isArray(json.tips)) setTips(json.tips.map(String));
    };
      useEffect(() => {
        if(!userId){
        return;
        }

        fetch(BACKEND_URL, {headers:{ 'X-User-Id': userId!},})
        .then((response: Response) => {
            if (!response.ok) {
            throw new Error(`Backend request failed with HTTP ${response.status}`);
            }
            return response.json();
        })
        .then((json: { phase?: unknown , recommendations?: Recommendation[], symptoms?:string[], tips?: string[] }) => {
            if (typeof json.phase !== 'string' || json.phase.trim().length === 0) {
            throw new Error('Backend response must contain a non-empty phase string.');
            }
            setPhase(json.phase);
            if (Array.isArray(json.recommendations)) {
                setRecs(json.recommendations.map(mapRec));
            }
            if (Array.isArray(json.symptoms)) {
            setSymptoms(json.symptoms.map((symptom: string) => String(symptom)));
            }
            if (Array.isArray(json.tips)) {
            setTips(json.tips.map((tip: string) => String(tip)));
            }
            setLoading(false);
        })
        .catch((error: unknown) => {
            console.error('Error fetching data:', error);
            setLoading(false);
        });
    }, [userId]);

   if (loading) {
       return (
         <View style={styles.screen}>
           <ActivityIndicator size="large" color='#edc1bf' />
         </View>
       );
     }
      

    
    return (
        <ThemedView style={[styles.container, { backgroundColor: theme.background }]}>
                 <ThemedView style={styles.title_container}>
                   <ThemedText type="title" style={[styles.title, { color: theme.headerText, paddingTop: 60, }]}>
                     {"Insights"}
                   
                   </ThemedText>
                   <ThemedView style={styles.divider} />
                   </ThemedView>
                   <ScrollView>
                <ThemedView style={styles.section}>
                   <ThemedView style={styles.title_container}>
                   <Text style={styles.code}>
                    You're in your {phase} phase, so today you may feel:
                   </Text>
                 </ThemedView>
                                 
                 <ThemedView style= {styles.symptomRows}>
                    {symptoms.map((symptom, index)=>(
                        <ThemedView key={index} style={styles.symptomContainers}>
                            <Text style={{ color: '#492A58', fontWeight: 'bold', fontSize: 14, textAlign: 'center', textOverflow:'wrap',
}}>
                            {symptom}
                            </Text>
                        </ThemedView>
                        ))}
                 </ThemedView>
                 </ThemedView>
                <Text style={styles.subheading}>
                    Recommendations
                </Text>
                <View style={{ gap: 10, paddingVertical: 10 }}>
                    {recs.map((rec) => (
                        <RecommendationCard key={rec.id} rec={rec} backendUrl={BACKEND_URL} onChange={applyResponse} />
                    ))}
                </View>
                <Text style={styles.subheading}>
                    Tips
                </Text>
                <ThemedView style={styles.divider} />
                <ThemedView style= {styles.tipRows}>
                    {tips.map((tip, index)=>(
                        <ThemedView key={index} style={styles.tipContainers}>
                            <Text style={styles.tipText}>
                            {tip}
                            </Text>
                        </ThemedView>
                    ))}
                </ThemedView>
                </ScrollView>
        </ThemedView>
    );
}
const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-start',
        flexDirection: 'column',
        alignItems: 'center',
        padding: 20,
        
    },
    screen: {
      flex: 1,
      justifyContent: 'flex-start',
      paddingHorizontal: 12,
      paddingTop: 100,
      backgroundColor: Colors.light.background,
    },
    title_container: {
      display:'flex',
      justifyContent: 'flex-start',
      alignItems: 'flex-start',
      width: '100%',
      gap:'16px',
      backgroundColor: 'transparent',
      paddingBottom: 20,
      
    },
    title: {
        //textAlign: 'center',
        fontSize: 24,
        padding:0,
        lineHeight: 25,
    },
    code: {
        color: Colors.light.headerText,
        fontSize: 16,
    }, 
    divider:{
      height: 3,
      width:'50%',
      backgroundColor: Colors.light.divider,
      marginVertical: 10,
    },
    symptomRows:{
        //flexDirection:'row',
        width:'100%',
        justifyContent:'center',
        flexWrap:'wrap',
        padding:20,
        gap:20,
        backgroundColor: 'transparent',

        

    },
    symptomContainers:{
        padding:10,
        borderRadius:100,
        backgroundColor:'#edd4d1',
        justifyContent:'center',
        alignContent:'center',
        width:'100%',
        borderWidth: 1,
        borderColor: '#492A58',
    },
    tipRows:{
        flexDirection:'row',
        flexWrap:'wrap',
        display:'flex',
        width:'100%',
        padding:20,
        gap:20,
        alignContent:'center',
        justifyContent:'center',
    },
    tipContainers:{
        padding:10,
        borderRadius:10,
        backgroundColor:Colors.light.phaseBoxBackground,
        justifyContent:'center',
        alignContent:'center',
        width:150,
        height:140,
        shadowColor: '#000000', 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.4, 
        shadowRadius: 4,
    },
    tipText:{
        fontSize:12,
        color:"#FFFFFF",
        textAlign:'center',
        textOverflow:'wrap',
    },
    subheading:{
        fontSize:20,
        color:'#edd4d1',
        fontWeight:'bold',
        textAlign:'left',
        paddingVertical: 20,
    },
    section:{
        height: 298,
        width: '100%',
        borderRadius:25,
        backgroundColor: Colors.light.phaseBoxBackground,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,

    },
});